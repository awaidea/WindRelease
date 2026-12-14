// 站点/鉴权配置读取（全部存 D1 settings 表，安装向导与后台设置页写入）
import type { Env } from './types';

export type SettingsMap = Record<string, string>;

let cache: { at: number; map: SettingsMap } | null = null;

export async function settings(env: Env, fresh = false): Promise<SettingsMap> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.map;
  let map: SettingsMap = {};
  try {
    const r = await env.DB.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>();
    map = Object.fromEntries((r.results ?? []).map((x) => [x.key, x.value]));
  } catch {
    map = {};
  }
  cache = { at: Date.now(), map };
  return map;
}

export function invalidateSettings() {
  cache = null;
}

/** 会话签名密钥：安装向导生成、存 D1；环境变量优先（兼容旧部署） */
export async function secretOf(env: Env): Promise<string> {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  const s = await settings(env);
  return s.secret_key || `wr:${s.admin_email_hash || 'fallback'}`;
}

export async function isInstalled(env: Env): Promise<boolean> {
  const row = await env.DB.prepare('SELECT 1 AS x FROM admin_accounts LIMIT 1').first().catch(() => null);
  if (row) return true;
  const s = await settings(env);
  return s.installed === '1';
}

export type OauthCfg = {
  enabled: boolean;
  name: string;
  authorize_url: string;
  token_url: string;
  userinfo_url: string;
  client_id: string;
  client_secret: string;
  scope: string;
  id_field: string;
  login_field: string;
  name_field: string;
  avatar_field: string;
};

/** 自定义 OAuth2 提供商（默认 GitHub 端点，可整体换成自建 GitLab/Gitea/任意兼容服务） */
export async function oauth(env: Env): Promise<OauthCfg | null> {
  const s = await settings(env);
  const client_id = s.oauth_client_id || env.GITHUB_CLIENT_ID || '';
  const client_secret = s.oauth_client_secret || env.GITHUB_CLIENT_SECRET || '';
  if (s.oauth_enabled !== '1' && !(client_id && client_secret)) return null;
  if (!client_id || !client_secret) return null;
  return {
    enabled: true,
    name: s.oauth_name || 'GitHub',
    client_id,
    client_secret,
    authorize_url: s.oauth_authorize_url || 'https://github.com/login/oauth/authorize',
    token_url: s.oauth_token_url || 'https://github.com/login/oauth/access_token',
    userinfo_url: s.oauth_userinfo_url || 'https://api.github.com/user',
    scope: s.oauth_scope || 'read:user',
    id_field: s.oauth_id_field || 'id',
    login_field: s.oauth_login_field || 'login',
    name_field: s.oauth_name_field || 'name',
    avatar_field: s.oauth_avatar_field || 'avatar_url',
  };
}
