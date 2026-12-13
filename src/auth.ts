// 鉴权：管理员会话（邮箱+密码，来自环境变量）、会话签发/校验、GitHub OAuth 访客身份
import type { Context } from 'hono';
import type { Env, AdminSession, GhUser } from './types';
import { cookieHeader, parseCookies, signPayload, verifyPayload } from './util';

export const ADMIN_COOKIE = 'wr_session';
export const USER_COOKIE = 'wr_user';
export const STATE_COOKIE = 'wr_oauth_state';

const secret = (env: Env) => env.SESSION_SECRET || `${env.ADMIN_EMAIL}:${env.ADMIN_PASSWORD}`;

/** 管理员会话 Cookie（7 天有效期的 HMAC 签名） */
export async function adminCookieHeader(env: Env): Promise<string> {
  const payload: AdminSession = { role: 'admin', exp: Math.floor(Date.now() / 1000) + 7 * 86400 };
  return cookieHeader(ADMIN_COOKIE, await signPayload(payload, secret(env)), { maxAge: 7 * 86400 });
}

export async function isAdmin(c: Context<{ Bindings: Env }>): Promise<boolean> {
  const token = parseCookies(c.req.raw)[ADMIN_COOKIE];
  const p = await verifyPayload<AdminSession>(token, secret(c.env));
  return p?.role === 'admin';
}

/** 访客 GitHub 身份（30 天签名 Cookie，不保存 access token） */
export async function ghUser(c: Context<{ Bindings: Env }>): Promise<GhUser | null> {
  const token = parseCookies(c.req.raw)[USER_COOKIE];
  return verifyPayload<GhUser>(token, secret(c.env));
}

export async function ghCookieHeader(user: GhUser, env: Env): Promise<string> {
  const payload: GhUser & { exp: number } = { ...user, exp: Math.floor(Date.now() / 1000) + 30 * 86400 };
  return cookieHeader(USER_COOKIE, await signPayload(payload, secret(env)), { maxAge: 30 * 86400 });
}
