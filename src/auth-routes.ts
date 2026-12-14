// 路由：管理员登录/登出/会话/改密 + 访客 OAuth2（默认 GitHub，支持自定义提供商）
import { Hono } from 'hono';
import type { Env } from './types';
import { STATE_COOKIE, adminCookieHeader, ghCookieHeader, ghUser, isAdmin } from './auth';
import { isInstalled, oauth, settings } from './store';
import { cookieHeader, parseCookies, randHex, safeEqualStr, safeLocalPath, sha256Hex, str } from './util';

export const authRoutes = new Hono<{ Bindings: Env }>();

// ---- 管理员：账号优先来自 D1（安装向导创建），环境变量作为旧部署兼容 ----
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
  if (!ok) return c.json({ error: '邮箱或密码错误' }, 401);
  c.header('Set-Cookie', await adminCookieHeader(env));
  return c.json({ ok: true });
});

authRoutes.post('/admin/logout', (c) => {
  c.header('Set-Cookie', cookieHeader('wr_session', '', { maxAge: 0 }));
  return c.json({ ok: true });
});

authRoutes.get('/session', async (c) => {
  const oa = await oauth(c.env);
  return c.json({
    admin: await isAdmin(c),
    user: await ghUser(c),
    oauth_enabled: Boolean(oa),
    oauth_name: oa?.name ?? 'GitHub',
  });
});

authRoutes.post('/admin/password', async (c) => {
  if (!(await isAdmin(c))) return c.json({ error: '未登录后台' }, 401);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const current = str(body.current, 200);
  const next = str(body.next, 200);
  if (next.length < 8) return c.json({ error: '新密码至少 8 位' }, 400);
  const s = await settings(c.env);
  const acct = await c.env.DB.prepare('SELECT id, pw_salt, pw_hash FROM admin_accounts WHERE email = ?')
    .bind(s.admin_email || '').first<{ id: string; pw_salt: string; pw_hash: string }>();
  if (!acct) return c.json({ error: '没有可修改的数据库账号（旧环境变量模式）' }, 400);
  if (!(await safeEqualStr(await sha256Hex(`${acct.pw_salt}:${current}`), acct.pw_hash)))
    return c.json({ error: '当前密码不正确' }, 401);
  const salt = randHex(16);
  await c.env.DB.prepare('UPDATE admin_accounts SET pw_salt = ?, pw_hash = ? WHERE id = ?')
    .bind(salt, await sha256Hex(`${salt}:${next}`), acct.id).run();
  return c.json({ ok: true });
});

// ---- 访客 OAuth2 登录 ----
export const ghRoutes = new Hono<{ Bindings: Env }>();

ghRoutes.get('/login', async (c) => {
  const oa = await oauth(c.env);
  if (!oa) return c.redirect('/?gh=unconfigured');
  const state = randHex(16);
  c.header('Set-Cookie', cookieHeader(STATE_COOKIE, state, { maxAge: 600 }));
  const next = safeLocalPath(c.req.query('next'));
  c.header('Set-Cookie', cookieHeader('wr_oauth_next', next, { maxAge: 600 }));
  const url = new URL(oa.authorize_url);
  url.searchParams.set('client_id', oa.client_id);
  url.searchParams.set('redirect_uri', new URL('/gh/callback', c.req.url).toString());
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', oa.scope);
  url.searchParams.set('state', state);
  return c.redirect(url.toString(), 302);
});

ghRoutes.get('/callback', async (c) => {
  const { env } = c;
  const oa = await oauth(env);
  const cookies = parseCookies(c.req.raw);
  const state = str(c.req.query('state'), 128);
  const code = str(c.req.query('code'), 512);
  if (!oa) return c.redirect('/?gh=unconfigured');
  if (!code || !state || state !== cookies[STATE_COOKIE]) return c.redirect('/?gh=badstate');

  const redirectUri = new URL('/gh/callback', c.req.url).toString();
  const tokenRes = await fetch(oa.token_url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      client_id: oa.client_id,
      client_secret: oa.client_secret,
      code,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!tokenJson.access_token) return c.redirect('/?gh=failed');

  const userRes = await fetch(oa.userinfo_url, {
    headers: {
      authorization: `Bearer ${tokenJson.access_token}`,
      accept: 'application/json',
      'user-agent': 'windrelease',
    },
  });
  if (!userRes.ok) return c.redirect('/?gh=failed');
  const g = (await userRes.json()) as Record<string, unknown>;
  const pick = (k: string) => str(g[k], 200);
  const id = pick(oa.id_field);
  const login = pick(oa.login_field) || id;
  if (!id || !login) return c.redirect('/?gh=failed');

  c.header(
    'Set-Cookie',
    await ghCookieHeader(
      { id, login, name: pick(oa.name_field) || login, avatar: pick(oa.avatar_field), provider: oa.name },
      env,
    ),
  );
  return c.redirect(safeLocalPath(c.req.query('next') || cookies['wr_oauth_next'] || '/'));
});

ghRoutes.post('/logout', (c) => {
  c.header('Set-Cookie', cookieHeader('wr_user', '', { maxAge: 0 }));
  return c.json({ ok: true });
});
