// 鉴权核心：管理员会话 + 访客 OAuth 身份（密钥来自安装向导写入 D1 的 secret_key，env 优先兼容）
import type { Context } from 'hono';
import type { Env, AdminSession, GhUser } from './types';
import { cookieHeader, parseCookies, signPayload, verifyPayload } from './util';
import { secretOf } from './store';

export const ADMIN_COOKIE = 'wr_session';
export const USER_COOKIE = 'wr_user';
export const STATE_COOKIE = 'wr_oauth_state';

/** 管理员会话 Cookie（7 天有效期的 HMAC 签名） */
export async function adminCookieHeader(env: Env): Promise<string> {
  const payload: AdminSession = { role: 'admin', exp: Math.floor(Date.now() / 1000) + 7 * 86400 };
  return cookieHeader(ADMIN_COOKIE, await signPayload(payload, await secretOf(env)), { maxAge: 7 * 86400 });
}

export async function isAdmin(c: Context<{ Bindings: Env }>): Promise<boolean> {
  const token = parseCookies(c.req.raw)[ADMIN_COOKIE];
  const p = await verifyPayload<AdminSession>(token, await secretOf(c.env));
  return p?.role === 'admin';
}

/** 访客 OAuth 身份（30 天签名 Cookie，不落库 access token） */
export async function ghUser(c: Context<{ Bindings: Env }>): Promise<GhUser | null> {
  const token = parseCookies(c.req.raw)[USER_COOKIE];
  return verifyPayload<GhUser>(token, await secretOf(c.env));
}

export async function ghCookieHeader(user: GhUser, env: Env): Promise<string> {
  const payload: GhUser & { exp: number } = { ...user, exp: Math.floor(Date.now() / 1000) + 30 * 86400 };
  return cookieHeader(USER_COOKIE, await signPayload(payload, await secretOf(env)), { maxAge: 30 * 86400 });
}
