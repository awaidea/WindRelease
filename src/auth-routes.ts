// 路由：管理员登录/登出/会话/改密/昵称 + 访客多 OAuth2 提供商
import { Hono } from 'hono';
import type { Env, GhUser } from './types';
import { ADMIN_COOKIE, STATE_COOKIE, adminCookieHeader, adminSession, ghCookieHeader, ghUser } from './auth';
import { isInstalled, providers, settings, invalidateSettings } from './store';
import { gravatarUrl, mirrorAvatar } from './avatar';
import { cookieHeader, parseCookies, randHex, safeEqualStr, safeLocalPath, sha256Hex, str } from './util';

export const authRoutes = new Hono<{ Bindings: Env }>();

// ---- 管理员：账号来自 D1（安装向导创建）；邮箱密码仅限管理员身份 ----
authRoutes.post('/admin/login', async (c) => {
  const { env } = c;
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const email = str(body.email, 120).toLowerCase();
  const password = str(body.password, 200);
  if (!(await isInstalled(env))) {
    return c.json({ error: '尚未安装：请先访问 /install 完成初始化' }, 409);
  }
  const acct = await env.DB.prepare('SELECT pw_salt, pw_hash FROM admin_accounts WHERE email = ?')
    .bind(email).first<{ pw_salt: string; pw_hash: string }>();
  let ok = false;
  if (acct) {
    ok = await safeEqualStr(await sha256Hex(`${acct.pw_salt}:${password}`), acct.pw_hash);
  } else if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    ok = (await safeEqualStr(email, env.ADMIN_EMAIL.trim().toLowerCase())) && (await safeEqualStr(password, env.ADMIN_PASSWORD));
  }
  if (!ok) return c.json({ error: '该邮箱或密码不正确（邮箱密码仅限管理员）' }, 401);
  c.header('Set-Cookie', await adminCookieHeader(env));
  return c.json({ ok: true });
});

authRoutes.post('/admin/logout', (c) => {
  c.header('Set-Cookie', cookieHeader(ADMIN_COOKIE, '', { maxAge: 0 }));
  return c.json({ ok: true });
});

authRoutes.get('/session', async (c) => {
  const admin = await adminSession(c);
  const user = await ghUser(c);
  const s = await settings(c.env);
  const list = await providers(c.env);
  return c.json({
    admin: Boolean(admin),
    admin_email: s.admin_email || c.env.ADMIN_EMAIL || '',
    profile: admin
      ? {
          kind: 'admin',
          name: admin.nick || s.admin_nickname || (s.admin_email || '').split('@')[0] || '管理员',
          avatar: s.admin_email ? gravatarUrl(s.admin_email, s) : '',
        }
      : user
        ? { kind: 'user', name: user.nickname || user.name || user.login, avatar: mirrorAvatar(user.avatar, s), provider: user.provider || '', login: user.login, profile_url: user.profile_url || '', nickname: user.nickname || '' }
        : null,
    nick: admin ? admin.nick || s.admin_nickname || '' : user?.nickname || '',
    providers: list.map((p) => ({ id: p.id, name: p.name })),
  });
});

// 设置/修改昵称：管理员写 settings 并续签 Cookie；访客重写身份 Cookie
authRoutes.post('/nickname', async (c) => {
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const nick = str(body.nickname, 24);
  if (nick.length < 1) return c.json({ error: '昵称为 1-24 个字符' }, 400);
  const admin = await adminSession(c);
  const user = await ghUser(c);
  if (admin) {
    await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('admin_nickname', nick).run();
    invalidateSettings();
    c.header('Set-Cookie', await adminCookieHeader(c.env));
    return c.json({ ok: true });
  }
  if (user) {
    const updated: GhUser = { ...user, nickname: nick };
    c.header('Set-Cookie', await ghCookieHeader(updated, c.env));
    return c.json({ ok: true });
  }
  return c.json({ error: '请先登录' }, 401);
});

// ---- 访客 OAuth2（多提供商）----
export const ghRoutes = new Hono<{ Bindings: Env }>();

ghRoutes.get('/login', async (c) => {
  const { env } = c;
  const pid = str(c.req.query('p'), 24);
  const list = await providers(env);
  const p = list.find((x) => x.id === pid) ?? list[0];
  if (!p) return c.redirect('/login?err=unconfigured');
  const state = `${p.id}.${randHex(16)}`;
  c.header('Set-Cookie', cookieHeader(STATE_COOKIE, state, { maxAge: 600 }));
  const next = safeLocalPath(c.req.query('next'));
  c.header('Set-Cookie', cookieHeader('wr_oauth_next', next, { maxAge: 600 }));
  const url = new URL(p.authorize_url);
  url.searchParams.set('client_id', p.client_id);
  url.searchParams.set('redirect_uri', new URL('/gh/callback', c.req.url).toString());
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', p.scope);
  url.searchParams.set('state', state);
  return c.redirect(url.toString(), 302);
});

ghRoutes.get('/callback', async (c) => {
  const { env } = c;
  const cookies = parseCookies(c.req.raw);
  const state = str(c.req.query('state'), 128);
  const code = str(c.req.query('code'), 512);
  const rawState = cookies[STATE_COOKIE] || '';
  const pid = rawState.split('.')[0] || '';
  const list = await providers(env);
  const p = list.find((x) => x.id === pid);
  if (!p) return c.redirect('/login?err=unconfigured');
  if (!code || !state || state !== rawState) return c.redirect('/login?err=badstate');

  const redirectUri = new URL('/gh/callback', c.req.url).toString();
  const tokenRes = await fetch(p.token_url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      client_id: p.client_id,
      client_secret: p.client_secret,
      code,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!tokenJson.access_token) return c.redirect('/login?err=failed');

  const userRes = await fetch(p.userinfo_url, {
    headers: {
      authorization: `Bearer ${tokenJson.access_token}`,
      accept: 'application/json',
      'user-agent': 'windrelease',
    },
  });
  if (!userRes.ok) return c.redirect('/login?err=failed');
  const g = (await userRes.json()) as Record<string, unknown>;
  const pick = (k: string) => str(g[k], 200);
  const id = pick(p.id_field);
  const login = pick(p.login_field) || id;
  if (!id || !login) return c.redirect('/login?err=failed');
  const profileUrl = (p.profile_url || '').replace('\{login\}', encodeURIComponent(login)).replace('\{id\}', encodeURIComponent(id));

  c.header(
    'Set-Cookie',
    await ghCookieHeader(
      { id, login, name: pick(p.name_field) || login, nickname: '', avatar: pick(p.avatar_field), provider: p.name, profile_url: profileUrl },
      env,
    ),
  );
  const next = safeLocalPath(c.req.query('next') || cookies['wr_oauth_next'] || '/');
  return c.redirect(next);
});

ghRoutes.post('/logout', (c) => {
  c.header('Set-Cookie', cookieHeader('wr_user', '', { maxAge: 0 }));
  return c.json({ ok: true });
});
