// 鉴权核心：管理员会话 + 访客 OAuth 身份（含昵称），密钥来自 D1/环境变量
import type { Context } from 'hono';
import type { Env, AdminSession, GhUser } from './types';
import { cookieHeader, parseCookies, signPayload, verifyPayload } from './util';
import { secretOf, settings } from './store';

export const ADMIN_COOKIE = 'wr_session';
export const USER_COOKIE = 'wr_user';
export const STATE_COOKIE = 'wr_oauth_state';

/** 管理员会话 Cookie（7 天 HMAC；带当前昵称） */
export async function adminCookieHeader(env: Env): Promise<string> {
  const s = await settings(env);
  const payload: AdminSession = {
    role: 'admin',
    nick: s.admin_nickname || '',
    exp: Math.floor(Date.now() / 1000) + 7 * 86400,
  };
  return cookieHeader(ADMIN_COOKIE, await signPayload(payload, await secretOf(env)), { maxAge: 7 * 86400 });
}

export async function adminSession(c: Context<{ Bindings: Env }>): Promise<AdminSession | null> {
  const token = parseCookies(c.req.raw)[ADMIN_COOKIE];
  const p = await verifyPayload<AdminSession>(token, await secretOf(c.env));
  return p?.role === 'admin' ? p : null;
}

export async function isAdmin(c: Context<{ Bindings: Env }>): Promise<boolean> {
  return (await adminSession(c)) !== null;
}

/** 访客 OAuth 身份（30 天签名 Cookie，不落库 access token；带昵称） */
export async function ghUser(c: Context<{ Bindings: Env }>): Promise<GhUser | null> {
  const token = parseCookies(c.req.raw)[USER_COOKIE];
  return verifyPayload<GhUser>(token, await secretOf(c.env));
}

export async function ghCookieHeader(user: GhUser, env: Env): Promise<string> {
  const payload: GhUser & { exp: number } = { ...user, exp: Math.floor(Date.now() / 1000) + 30 * 86400 };
  return cookieHeader(USER_COOKIE, await signPayload(payload, await secretOf(env)), { maxAge: 30 * 86400 });
}
