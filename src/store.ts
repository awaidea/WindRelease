// 站点/鉴权/主题/OAuth 提供商配置（全部存 D1 settings 表）
import type { Env, OAuthProvider } from './types';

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

export const GH_DEFAULTS = {
  name: 'GitHub',
  authorize_url: 'https://github.com/login/oauth/authorize',
  token_url: 'https://github.com/login/oauth/access_token',
  userinfo_url: 'https://api.github.com/user',
  scope: 'read:user',
  profile_url: 'https://github.com/{login}',
  id_field: 'id',
  login_field: 'login',
  name_field: 'name',
  avatar_field: 'avatar_url',
};

function fill(p: Partial<OAuthProvider> & { id: string }): OAuthProvider {
  return { ...GH_DEFAULTS, name: p.id, client_id: '', client_secret: '', ...p,
    // 空端点也回到默认
    authorize_url: p.authorize_url || GH_DEFAULTS.authorize_url,
    token_url: p.token_url || GH_DEFAULTS.token_url,
    userinfo_url: p.userinfo_url || GH_DEFAULTS.userinfo_url,
    scope: p.scope || GH_DEFAULTS.scope,
    profile_url: p.profile_url || GH_DEFAULTS.profile_url,
    id_field: p.id_field || GH_DEFAULTS.id_field,
    login_field: p.login_field || GH_DEFAULTS.login_field,
    name_field: p.name_field || GH_DEFAULTS.name_field,
    avatar_field: p.avatar_field || GH_DEFAULTS.avatar_field,
  } as OAuthProvider;
}

/** 多 OAuth2 提供商（oauth_providers JSON），并兼容旧的单 OAuth 配置 */
export async function providers(env: Env): Promise<OAuthProvider[]> {
  const s = await settings(env);
  const out: OAuthProvider[] = [];
  try {
    const arr = JSON.parse(s.oauth_providers || '[]');
    if (Array.isArray(arr)) {
      for (const p of arr) {
        if (p && typeof p.id === 'string' && p.client_id && p.client_secret) {
          out.push(fill({ ...p, id: p.id.slice(0, 24) }));
        }
      }
    }
  } catch {
    /* ignore malformed */
  }
  const legacyId = s.oauth_client_id || env.GITHUB_CLIENT_ID || '';
  const legacySecret = s.oauth_client_secret || env.GITHUB_CLIENT_SECRET || '';
  if (legacyId && legacySecret && !out.some((p) => p.client_id === legacyId)) {
    out.push(
      fill({
        id: s.oauth_id || 'github',
        name: s.oauth_name || 'GitHub',
        client_id: legacyId,
        client_secret: legacySecret,
        authorize_url: s.oauth_authorize_url || '',
        token_url: s.oauth_token_url || '',
        userinfo_url: s.oauth_userinfo_url || '',
        scope: s.oauth_scope || '',
      }),
    );
  }
  return out.slice(0, 8);
}

export type ThemeConfig = {
  accent: string;
  mode: 'system' | 'light' | 'dark';
  page_bg: string;
  card_bg: string;
  hero_bg: string;
  card_style: 'soft' | 'outline' | 'shadow' | 'flat';
  font: string;
  font_url: string;
  custom_css: string;
  custom_js: string;
};

export async function themeOf(env: Env): Promise<ThemeConfig> {
  const s = await settings(env);
  return parseTheme(s.theme_json || '');
}

export function parseTheme(raw: string): ThemeConfig {
  const d: ThemeConfig = {
    accent: '#0f6cbd', mode: 'system', page_bg: '', card_bg: '', hero_bg: '',
    card_style: 'soft', font: '', font_url: '', custom_css: '', custom_js: '',
  };
  try {
    const j = JSON.parse(raw || '{}');
    if (j && typeof j === 'object') {
      if (/^#[0-9a-fA-F]{6}$/.test(j.accent)) d.accent = j.accent;
      if (['system', 'light', 'dark'].includes(j.mode)) d.mode = j.mode;
      d.page_bg = String(j.page_bg || '').slice(0, 600);
      d.card_bg = String(j.card_bg || '').slice(0, 600);
      d.hero_bg = String(j.hero_bg || '').slice(0, 600);
      if (['soft', 'outline', 'shadow', 'flat'].includes(j.card_style)) d.card_style = j.card_style;
      d.font = String(j.font || '').slice(0, 200);
      d.font_url = String(j.font_url || '').slice(0, 500);
      d.custom_css = String(j.custom_css || '').slice(0, 20000);
      d.custom_js = String(j.custom_js || '').slice(0, 20000);
    }
  } catch {
    /* use defaults */
  }
  return d;
}
