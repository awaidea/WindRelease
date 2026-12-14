// 安装向导（数据库注入 + 管理员建立 + OAuth/站点初始化），完成后自动禁用
import { Hono } from 'hono';
import type { Env } from './types';
import { isInstalled, invalidateSettings, settings } from './store';
import { adminCookieHeader } from './auth';
import { randHex, sha256Hex, str, newId, nowIso } from './util';

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS admin_accounts (
     id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, pw_salt TEXT NOT NULL,
     pw_hash TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS projects (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT NOT NULL DEFAULT '',
     description TEXT NOT NULL DEFAULT '', repo TEXT NOT NULL DEFAULT '',
     homepage TEXT NOT NULL DEFAULT '', docs TEXT NOT NULL DEFAULT '',
     color TEXT NOT NULL DEFAULT '#0f6cbd', links_label TEXT NOT NULL DEFAULT '项目链接',
     require_assets INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
     sort INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS releases (
     id TEXT PRIMARY KEY, project_id TEXT NOT NULL, version TEXT NOT NULL,
     title TEXT NOT NULL DEFAULT '', channel TEXT NOT NULL DEFAULT 'stable',
     notes TEXT NOT NULL DEFAULT '', published_at TEXT NOT NULL,
     author TEXT NOT NULL DEFAULT '', author_email TEXT NOT NULL DEFAULT '',
     meta TEXT NOT NULL DEFAULT '[]', hidden INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_releases_project ON releases (project_id, published_at DESC)`,
  `CREATE TABLE IF NOT EXISTS release_assets (
     id TEXT PRIMARY KEY, release_id TEXT NOT NULL, label TEXT NOT NULL,
     url TEXT NOT NULL, note TEXT NOT NULL DEFAULT '')`,
  `CREATE INDEX IF NOT EXISTS idx_assets_release ON release_assets (release_id)`,
  `CREATE TABLE IF NOT EXISTS comments (
     id TEXT PRIMARY KEY, project_id TEXT NOT NULL, release_id TEXT,
     gh_id TEXT NOT NULL, gh_login TEXT NOT NULL, gh_name TEXT NOT NULL DEFAULT '',
     gh_avatar TEXT NOT NULL DEFAULT '', content TEXT NOT NULL,
     hidden INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_release ON comments (release_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_comments_project ON comments (project_id, created_at)`,
];

// 旧库升级：新增列（已存在则逐条忽略报错，SQLite 不支持 ADD COLUMN IF NOT EXISTS）
const UPGRADE_STATEMENTS = [
  `ALTER TABLE releases ADD COLUMN author TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE releases ADD COLUMN author_email TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE releases ADD COLUMN meta TEXT NOT NULL DEFAULT '[]'`,
  `ALTER TABLE projects ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0`,
];

export async function injectSchema(env: Env) {
  for (const sql of SCHEMA_STATEMENTS) {
    await env.DB.prepare(sql).run().catch(() => {});
  }
  for (const sql of UPGRADE_STATEMENTS) {
    await env.DB.prepare(sql).run().catch(() => {});
  }
}

async function putSetting(env: Env, key: string, value: string) {
  await env.DB.prepare(
    `INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
  ).bind(key, value).run();
}

export const setupRoutes = new Hono<{ Bindings: Env }>();

setupRoutes.get('/status', async (c) => {
  const installed = await isInstalled(c.env);
  return c.json({ installed, needs_setup: !installed });
});

setupRoutes.post('/install', async (c) => {
  if (await isInstalled(c.env)) return c.json({ error: '系统已安装，如需重置请删除 D1 中 admin_accounts 数据' }, 403);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const email = str(body.email, 120).toLowerCase();
  const password = str(body.password, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: '管理员邮箱格式不正确' }, 400);
  if (password.length < 8) return c.json({ error: '管理员密码至少 8 位' }, 400);

  // 1) 数据库结构注入（幂等）
  await injectSchema(c.env);

  // 2) 管理员账号（加盐散列存储）
  const salt = randHex(16);
  const hash = await sha256Hex(`${salt}:${password}`);
  await c.env.DB.prepare('INSERT INTO admin_accounts (id, email, pw_salt, pw_hash, created_at) VALUES (?,?,?,?,?)')
    .bind(newId(), email, salt, hash, nowIso()).run();
  await putSetting(c.env, 'admin_email', email);

  // 3) 会话密钥 + 站点初始配置
  const secret = randHex(32);
  await putSetting(c.env, 'secret_key', secret);
  await putSetting(c.env, 'admin_email_hash', hash.slice(0, 8));
  await putSetting(c.env, 'site_title', str(body.site_title, 60) || 'WindRelease');
  await putSetting(c.env, 'site_desc', str(body.site_desc, 300));
  const siteIcon = str(body.site_icon, 4000);
  if (siteIcon) await putSetting(c.env, 'site_icon', siteIcon);
  if (!str((await settings(c.env)).site_tagline, 1)) await putSetting(c.env, 'site_tagline', '项目发行目录与发行说明');
  if (str(body.footer, 500)) await putSetting(c.env, 'footer', str(body.footer, 500));

  // 4) OAuth（可留空，之后在设置面板填写自定义 OAuth2 提供商）
  const clientId = str(body.oauth_client_id, 120);
  const clientSecret = str(body.oauth_client_secret, 200);
  if (clientId && clientSecret) {
    await putSetting(c.env, 'oauth_client_id', clientId);
    await putSetting(c.env, 'oauth_client_secret', clientSecret);
    await putSetting(c.env, 'oauth_enabled', '1');
    if (str(body.oauth_name, 40)) await putSetting(c.env, 'oauth_name', str(body.oauth_name, 40));
    if (str(body.oauth_authorize_url, 300)) await putSetting(c.env, 'oauth_authorize_url', str(body.oauth_authorize_url, 300));
    if (str(body.oauth_token_url, 300)) await putSetting(c.env, 'oauth_token_url', str(body.oauth_token_url, 300));
    if (str(body.oauth_userinfo_url, 300)) await putSetting(c.env, 'oauth_userinfo_url', str(body.oauth_userinfo_url, 300));
  }

  await putSetting(c.env, 'installed', '1');
  invalidateSettings();

  c.header('Set-Cookie', await adminCookieHeader(c.env));
  return c.json({ ok: true });
});
