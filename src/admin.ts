// 管理 API（需管理员会话）：项目/版本(含发行者/自定义项)/资产/评论/站点配置/OAuth 提供商/主题
import { Hono } from 'hono';
import type { Env } from './types';
import { isAdmin } from './auth';
import { isUrl, newId, nowIso, str } from './util';
import { invalidateSettings, settings } from './store';

export const adminRoutes = new Hono<{ Bindings: Env }>();

adminRoutes.use('*', async (c, next) => {
  if (!(await isAdmin(c))) return c.json({ error: '未登录后台' }, 401);
  return next();
});

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,48}$/;
const CHANNELS = ['stable', 'beta', 'alpha', 'rc', 'lts', 'nightly'];

function projectBody(body: Record<string, unknown>) {
  return {
    name: str(body.name, 80),
    tagline: str(body.tagline, 200),
    description: str(body.description, 20000),
    repo: str(body.repo, 300),
    homepage: str(body.homepage, 300),
    docs: str(body.docs, 300),
    color: /^#[0-9a-fA-F]{6}$/.test(str(body.color, 9)) ? str(body.color, 9) : '#0f6cbd',
    links_label: str(body.links_label, 30) || '项目链接',
    require_assets: body.require_assets ? 1 : 0,
    sort: Number.isFinite(Number(body.sort)) ? Math.trunc(Number(body.sort)) : 0,
  };
}

// 自定义项：[{label,value}]，补充信息（校验和、依赖、平台…）
function metaList(v: unknown): string {
  if (!Array.isArray(v)) return '[]';
  const out = v
    .map((x) => ({
      label: str((x as Record<string, unknown>)?.label, 40),
      value: str((x as Record<string, unknown>)?.value, 300),
    }))
    .filter((x) => x.label)
    .slice(0, 30);
  return JSON.stringify(out);
}

adminRoutes.get('/overview', async (c) => {
  const q = async (sql: string) => ((await c.env.DB.prepare(sql).first<{ n: number }>())?.n ?? 0);
  const [projects, releases, comments, pendingHidden] = await Promise.all([
    q('SELECT COUNT(*) n FROM projects'),
    q('SELECT COUNT(*) n FROM releases'),
    q('SELECT COUNT(*) n FROM comments'),
    q('SELECT COUNT(*) n FROM comments WHERE hidden = 1'),
  ]);
  const recent = (
    await c.env.DB.prepare(
      `SELECT r.id, r.version, r.published_at, p.id AS project_slug, p.name AS project_name
       FROM releases r JOIN projects p ON p.id = r.project_id
       ORDER BY datetime(r.published_at) DESC LIMIT 6`,
    ).all()
  ).results ?? [];
  const s = await settings(c.env);
  return c.json({
    stats: { projects, releases, comments, pendingHidden },
    recent,
    admin_email: s.admin_email || c.env.ADMIN_EMAIL || '',
  });
});

adminRoutes.get('/projects', async (c) => {
  const projects = (
    await c.env.DB.prepare(
      `SELECT p.*,
              (SELECT COUNT(*) FROM releases r WHERE r.project_id = p.id) AS release_count,
              (SELECT r.version FROM releases r WHERE r.project_id = p.id
                ORDER BY datetime(r.published_at) DESC, r.rowid DESC LIMIT 1) AS latest_version
       FROM projects p ORDER BY p.sort DESC, p.updated_at DESC`,
    ).all()
  ).results ?? [];
  return c.json({ projects });
});

adminRoutes.post('/projects', async (c) => {
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const id = str(body.id, 60).toLowerCase();
  const b = projectBody(body);
  if (!SLUG_RE.test(id)) return c.json({ error: '项目标识仅支持小写字母、数字、连字符（2-49 位）' }, 400);
  if (!b.name) return c.json({ error: '项目名称必填' }, 400);
  const exists = await c.env.DB.prepare('SELECT 1 FROM projects WHERE id = ?').bind(id).first();
  if (exists) return c.json({ error: '项目标识已存在' }, 409);
  const t = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO projects (id, name, tagline, description, repo, homepage, docs, color, links_label, require_assets, sort, hidden, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,0,?,?)`,
  )
    .bind(id, b.name, b.tagline, b.description, b.repo, b.homepage, b.docs, b.color, b.links_label, b.require_assets, b.sort, t, t)
    .run();
  return c.json({ ok: true, id });
});

adminRoutes.put('/projects/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const p = await c.env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!p) return c.json({ error: '项目不存在' }, 404);
  const b = projectBody({ ...p, ...body });
  const hidden = body.hidden === undefined ? (p.hidden as number) : body.hidden ? 1 : 0;
  await c.env.DB.prepare(
    `UPDATE projects SET name=?, tagline=?, description=?, repo=?, homepage=?, docs=?, color=?, links_label=?, require_assets=?, sort=?, hidden=?, updated_at=? WHERE id=?`,
  )
    .bind(b.name, b.tagline, b.description, b.repo, b.homepage, b.docs, b.color, b.links_label, b.require_assets, b.sort, hidden, nowIso(), id)
    .run();
  return c.json({ ok: true });
});

adminRoutes.delete('/projects/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  await c.env.DB.batch([
    c.env.DB.prepare(`DELETE FROM release_assets WHERE release_id IN (SELECT id FROM releases WHERE project_id = ?)`).bind(id),
    c.env.DB.prepare('DELETE FROM comments WHERE project_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM releases WHERE project_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});

function assetList(v: unknown): { label: string; url: string; note: string }[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((a) => ({
      label: str((a as Record<string, unknown>)?.label, 80),
      url: str((a as Record<string, unknown>)?.url, 600),
      note: str((a as Record<string, unknown>)?.note, 120),
    }))
    .filter((a) => isUrl(a.url) && a.label)
    .slice(0, 30);
}

adminRoutes.get('/projects/:id/releases', async (c) => {
  const id = str(c.req.param('id'), 60);
  const releases = (
    await c.env.DB.prepare(
      `SELECT id, version, title, channel, notes, published_at, author, author_email, meta, hidden, created_at,
              (SELECT COUNT(*) FROM release_assets a WHERE a.release_id = r.id) AS asset_count
       FROM releases r WHERE project_id = ? ORDER BY datetime(published_at) DESC, rowid DESC LIMIT 200`,
    )
      .bind(id)
      .all()
  ).results ?? [];
  return c.json({ releases });
});

adminRoutes.post('/projects/:id/releases', async (c) => {
  const projectId = str(c.req.param('id'), 60);
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE id = ?').bind(projectId).first<{ id: string; require_assets: number }>();
  if (!project) return c.json({ error: '项目不存在' }, 404);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const version = str(body.version, 60);
  const assets = assetList(body.assets);
  if (!version) return c.json({ error: '版本号必填' }, 400);
  if (project.require_assets && assets.length === 0)
    return c.json({ error: '该项目要求发行版本至少提供一个资产/资源链接' }, 400);
  const dup = await c.env.DB.prepare('SELECT 1 FROM releases WHERE project_id = ? AND version = ?').bind(projectId, version).first();
  if (dup) return c.json({ error: '该版本号已存在（保留历史更新可修改旧版本）' }, 409);
  const id = newId();
  const t = nowIso();
  const published = str(body.published_at, 40) || t.slice(0, 10);
  const channel = CHANNELS.includes(str(body.channel, 20)) ? str(body.channel, 20) : 'stable';
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO releases (id, project_id, version, title, channel, notes, published_at, author, author_email, meta, hidden, created_at, updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(
      id,
      projectId,
      version,
      str(body.title, 120),
      channel,
      str(body.notes, 50000),
      /^\d{4}-\d{2}-\d{2}/.test(published) ? published : t.slice(0, 10),
      str(body.author, 60),
      str(body.author_email, 120).toLowerCase(),
      metaList(body.meta),
      body.hidden ? 1 : 0,
      t,
      t,
    ),
    ...assets.map((a) =>
      c.env.DB.prepare('INSERT INTO release_assets (id, release_id, label, url, note) VALUES (?,?,?,?,?)').bind(newId(), id, a.label, a.url, a.note),
    ),
  ]);
  return c.json({ ok: true, id });
});

adminRoutes.put('/releases/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  const r = await c.env.DB.prepare('SELECT * FROM releases WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!r) return c.json({ error: '版本不存在' }, 404);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const assets = assetList(body.assets);
  const project = await c.env.DB.prepare('SELECT require_assets FROM projects WHERE id = ?').bind(r.project_id as string).first<{ require_assets: number }>();
  if (project?.require_assets && assets.length === 0)
    return c.json({ error: '该项目要求发行版本至少提供一个资产/资源链接' }, 400);
  const version = str(body.version, 60) || (r.version as string);
  const published = str(body.published_at, 40) || (r.published_at as string);
  const channel = CHANNELS.includes(str(body.channel, 20)) ? str(body.channel, 20) : (r.channel as string);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE releases SET version=?, title=?, channel=?, notes=?, published_at=?, author=?, author_email=?, meta=?, hidden=?, updated_at=? WHERE id=?`,
    ).bind(
      version,
      body.title === undefined ? (r.title as string) : str(body.title, 120),
      channel,
      body.notes === undefined ? (r.notes as string) : str(body.notes, 50000),
      /^\d{4}-\d{2}-\d{2}/.test(published) ? published : (r.published_at as string),
      body.author === undefined ? (r.author as string) : str(body.author, 60),
      body.author_email === undefined ? (r.author_email as string) : str(body.author_email, 120).toLowerCase(),
      body.meta === undefined ? (r.meta as string) || '[]' : metaList(body.meta),
      body.hidden === undefined ? (r.hidden as number) : body.hidden ? 1 : 0,
      nowIso(),
      id,
    ),
    c.env.DB.prepare('DELETE FROM release_assets WHERE release_id = ?').bind(id),
    ...assets.map((a) =>
      c.env.DB.prepare('INSERT INTO release_assets (id, release_id, label, url, note) VALUES (?,?,?,?,?)').bind(newId(), id, a.label, a.url, a.note),
    ),
  ]);
  return c.json({ ok: true });
});

adminRoutes.get('/releases/:id/assets', async (c) => {
  const id = str(c.req.param('id'), 60);
  const assets = (
    await c.env.DB.prepare('SELECT id, label, url, note FROM release_assets WHERE release_id = ? ORDER BY rowid').bind(id).all()
  ).results ?? [];
  return c.json({ assets });
});

adminRoutes.delete('/releases/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM release_assets WHERE release_id = ?').bind(id),
    c.env.DB.prepare('UPDATE comments SET release_id = NULL WHERE release_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM releases WHERE id = ?').bind(id),
  ]);
  return c.json({ ok: true });
});

const commentCols = `cm.id, cm.project_id, cm.release_id, cm.gh_login, cm.gh_name, cm.gh_avatar, cm.content, cm.hidden, cm.created_at,
  p.name AS project_name, r.version AS release_version`;

adminRoutes.get('/comments', async (c) => {
  const onlyHidden = c.req.query('hidden') === '1';
  const comments = (
    await c.env.DB.prepare(
      `SELECT ${commentCols} FROM comments cm
       JOIN projects p ON p.id = cm.project_id
       LEFT JOIN releases r ON r.id = cm.release_id
       ${onlyHidden ? 'WHERE cm.hidden = 1' : ''}
       ORDER BY datetime(cm.created_at) DESC LIMIT 300`,
    ).all()
  ).results ?? [];
  return c.json({ comments });
});

adminRoutes.patch('/comments/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  await c.env.DB.prepare('UPDATE comments SET hidden = ? WHERE id = ?').bind(body.hidden ? 1 : 0, id).run();
  return c.json({ ok: true });
});

adminRoutes.delete('/comments/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  await c.env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});

// ---- 站点配置 / 主题 / OAuth 提供商（存 D1；敏感项只写不回显明文） ----
const SETTING_KEYS = [
  'site_title', 'site_tagline', 'announcement', 'footer',
  'site_icon', 'site_desc',
  'theme_json', 'oauth_providers',
  'oauth_enabled', 'oauth_name', 'oauth_client_id', 'oauth_client_secret',
  'oauth_authorize_url', 'oauth_token_url', 'oauth_userinfo_url', 'oauth_scope',
  'gravatar_base', 'gravatar_default', 'avatar_mirror_prefix',
];
const SECRET_KEYS = new Set(['oauth_client_secret', 'secret_key']);
const MASK = '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022';

function maskProviders(raw: string): string {
  try {
    const arr = JSON.parse(raw || '[]');
    if (!Array.isArray(arr)) return '[]';
    return JSON.stringify(arr.map((p) => ({ ...p, client_secret: p.client_secret ? MASK : '' })));
  } catch {
    return '[]';
  }
}

function unmaskProviders(next: string, prev: string): string {
  try {
    const n = JSON.parse(next || '[]');
    const o = JSON.parse(prev || '[]');
    if (!Array.isArray(n)) return '[]';
    return JSON.stringify(
      n.slice(0, 8).map((p) => {
        if (p?.client_secret === MASK) {
          const hit = Array.isArray(o) ? o.find((x) => x?.id === p.id) : null;
          return { ...p, client_secret: hit?.client_secret || '' };
        }
        return p;
      }),
    );
  } catch {
    return '[]';
  }
}

adminRoutes.get('/settings', async (c) => {
  const s = await settings(c.env, true);
  const out: Record<string, string> = {};
  for (const k of SETTING_KEYS) {
    if (k === 'oauth_providers') out[k] = maskProviders(s[k] ?? '');
    else if (SECRET_KEYS.has(k)) out[k] = s[k] ? MASK : '';
    else out[k] = s[k] ?? '';
  }
  out.oauth_client_secret_set = s.oauth_client_secret ? '1' : '';
  return c.json({ settings: out });
});

adminRoutes.put('/settings', async (c) => {
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const cur = await settings(c.env, true);
  const stmts = SETTING_KEYS.filter((k) => typeof body[k] === 'string').map((k) => {
    let v = String(body[k]);
    if (SECRET_KEYS.has(k) && v === MASK) v = cur[k] ?? '';
    if (k === 'oauth_providers') v = unmaskProviders(v, cur.oauth_providers ?? '');
    const max = k === 'theme_json' || k === 'oauth_providers' ? 30000 : k === 'oauth_client_secret' || k === 'oauth_client_id' ? 300 : k === 'site_desc' ? 300 : k === 'site_icon' ? 60000 : 500;
    return c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, str(v, max));
  });
  if (stmts.length) await c.env.DB.batch(stmts);
  invalidateSettings();
  return c.json({ ok: true });
});
