// 路由：管理员登录/登出/会话查询 + 访客 GitHub OAuth
import { Hono } from 'hono';
import type { Env } from './types';
import { STATE_COOKIE, adminCookieHeader, ghCookieHeader, ghUser, isAdmin } from './auth';
import { cookieHeader, parseCookies, randHex, safeEqualStr, safeLocalPath, str } from './util';

export const authRoutes = new Hono<{ Bindings: Env }>();

// ---- 管理员（邮箱/密码来自环境变量，恒定时间比较） ----
authRoutes.post('/admin/login', async (c) => {
  const { env } = c;
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const email = str(body.email, 120).toLowerCase();
  const password = str(body.password, 200);
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    return c.json({ error: '后台未配置：缺少 ADMIN_EMAIL / ADMIN_PASSWORD 环境变量' }, 500);
  }
  const okEmail = await safeEqualStr(email, env.ADMIN_EMAIL.trim().toLowerCase());
  const okPass = await safeEqualStr(password, env.ADMIN_PASSWORD);
  if (!okEmail || !okPass) return c.json({ error: '邮箱或密码错误' }, 401);
  c.header('Set-Cookie', await adminCookieHeader(env));
  return c.json({ ok: true });
});

authRoutes.post('/admin/logout', (c) => {
  c.header('Set-Cookie', cookieHeader('wr_session', '', { maxAge: 0 }));
  return c.json({ ok: true });
});

authRoutes.get('/session', async (c) => {
  return c.json({
    admin: await isAdmin(c),
    user: await ghUser(c),
    github_enabled: Boolean(c.env.GITHUB_CLIENT_ID && c.env.GITHUB_CLIENT_SECRET),
  });
});

// ---- 访客 GitHub OAuth：仅用于评论/反馈署名 ----
export const ghRoutes = new Hono<{ Bindings: Env }>();

ghRoutes.get('/login', (c) => {
  const { env } = c;
  if (!env.GITHUB_CLIENT_ID) return c.redirect('/?gh=unconfigured');
  const state = randHex(16);
  c.header('Set-Cookie', cookieHeader(STATE_COOKIE, state, { maxAge: 600 }));
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', env.GITHUB_CLIENT_ID);
  url.searchParams.set('redirect_uri', new URL('/gh/callback', c.req.url).toString());
  url.searchParams.set('scope', 'read:user');
  url.searchParams.set('state', state);
  return c.redirect(url.toString(), 302);
});

ghRoutes.get('/callback', async (c) => {
  const { env } = c;
  const cookies = parseCookies(c.req.raw);
  const state = str(c.req.query('state'), 128);
  const code = str(c.req.query('code'), 512);
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return c.redirect('/?gh=unconfigured');
  if (!code || !state || state !== cookies[STATE_COOKIE]) return c.redirect('/?gh=badstate');

  const redirectUri = new URL('/gh/callback', c.req.url).toString();
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri,
    }),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!tokenJson.access_token) return c.redirect('/?gh=failed');

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      authorization: `Bearer ${tokenJson.access_token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'windrelease',
    },
  });
  if (!userRes.ok) return c.redirect('/?gh=failed');
  const g = (await userRes.json()) as { id?: number; login?: string; name?: string; avatar_url?: string };
  if (!g.id || !g.login) return c.redirect('/?gh=failed');

  c.header(
    'Set-Cookie',
    await ghCookieHeader(
      { id: String(g.id), login: g.login, name: g.name || g.login, avatar: g.avatar_url || '' },
      env,
    ),
  );
  return c.redirect(safeLocalPath(c.req.query('next')));
});

ghRoutes.post('/logout', (c) => {
  c.header('Set-Cookie', cookieHeader('wr_user', '', { maxAge: 0 }));
  return c.json({ ok: true });
});
