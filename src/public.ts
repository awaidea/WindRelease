// 公开 API：站点配置(含主题/提供商)、项目目录、发行历史(发行者/自定义项/资产)、访客评论
import { Hono } from 'hono';
import type { Env } from './types';
import { ghUser, isAdmin } from './auth';
import { isUrl, newId, nowIso, str } from './util';
import { gravatarUrl, mirrorAvatar } from './avatar';
import { providers, parseTheme, settings } from './store';

export const publicRoutes = new Hono<{ Bindings: Env }>();

const releaseCols = `r.id, r.project_id, r.version, r.title, r.channel, r.published_at, r.author, r.author_email, r.meta, r.created_at, r.updated_at, r.hidden`;

function parseMeta(v: unknown): { label: string; value: string }[] {
  try {
    const m = JSON.parse(String(v || '[]'));
    return Array.isArray(m)
      ? m.filter((x) => x && typeof x.label === 'string').map((x) => ({ label: x.label, value: String(x.value ?? '') })).slice(0, 30)
      : [];
  } catch {
    return [];
  }
}

async function buildRelease(r: Record<string, unknown>, s: Record<string, string>) {
  const email = String(r.author_email || '') || (s.admin_email ?? '').toLowerCase();
  const author = String(r.author || '') || String(r.author_email || '') || s.admin_email || '';
  return {
    ...r,
    meta: parseMeta(r.meta),
    author,
    author_avatar: email ? gravatarUrl(email, s) : '',
  };
}

publicRoutes.get('/config', async (c) => {
  const s = await settings(c.env);
  const list = await providers(c.env);
  return c.json({
    site: {
      site_title: s.site_title || 'WindRelease',
      site_tagline: s.site_tagline || '项目发行目录与发行说明',
      announcement: s.announcement || '',
      footer: s.footer || '',
      site_icon: s.site_icon || '',
      site_logo: s.site_logo || '',
      site_desc: s.site_desc || '',
    },
    theme: parseTheme(s.theme_json || ''),
    providers: list.map((p) => ({ id: p.id, name: p.name })),
    oauth: list.length ? { enabled: true, name: list[0].name } : { enabled: false, name: 'GitHub' },
    github_enabled: list.length > 0,
    admin_configured: true,
  });
});

publicRoutes.get('/projects', async (c) => {
  const projects = await c.env.DB.prepare(
    `SELECT p.id, p.name, p.tagline, p.color, p.sort, p.updated_at,
            (SELECT COUNT(*) FROM releases r WHERE r.project_id = p.id AND r.hidden = 0) AS release_count,
            (SELECT r.version FROM releases r WHERE r.project_id = p.id AND r.hidden = 0
              ORDER BY datetime(r.published_at) DESC, r.rowid DESC LIMIT 1) AS latest_version
     FROM projects p WHERE p.hidden = 0 ORDER BY p.sort DESC, p.updated_at DESC`,
  ).all();
  return c.json({ projects: projects.results ?? [] });
});

publicRoutes.get('/projects/:slug', async (c) => {
  const slug = str(c.req.param('slug'), 60);
  const project = await c.env.DB.prepare('SELECT * FROM projects WHERE id = ? AND hidden = 0').bind(slug).first();
  if (!project) return c.json({ error: '项目不存在' }, 404);

  const releases = (
    await c.env.DB.prepare(
      `SELECT ${releaseCols},
              (SELECT COUNT(*) FROM comments cm WHERE cm.release_id = r.id AND cm.hidden = 0) AS comment_count
       FROM releases r WHERE r.project_id = ? AND r.hidden = 0
       ORDER BY datetime(r.published_at) DESC, r.rowid DESC`,
    )
      .bind(slug)
      .all<Record<string, unknown>>()
  ).results ?? [];

  const s = await settings(c.env);
  const ids = releases.map((r) => r.id as string);
  const assetRows = ids.length
    ? (
        await c.env.DB.prepare(
          `SELECT release_id, label, url, note FROM release_assets WHERE release_id IN (${ids.map(() => '?').join(',')}) ORDER BY rowid`,
        )
          .bind(...ids)
          .all<{ release_id: string; label: string; url: string; note: string }>()
      ).results ?? []
    : [];

  const withAssets = await Promise.all(
    releases.map(async (r) => ({ ...(await buildRelease(r, s)), assets: assetRows.filter((a) => a.release_id === r.id) })),
  );
  return c.json({ project, releases: withAssets });
});

publicRoutes.get('/releases/:id', async (c) => {
  const id = str(c.req.param('id'), 60);
  const release = (await c.env.DB
    .prepare(`SELECT ${releaseCols}, r.notes FROM releases r WHERE r.id = ? AND r.hidden = 0`)
    .bind(id)
    .first<Record<string, unknown>>())!;
  if (!release) return c.json({ error: '版本不存在' }, 404);
  const assets = (
    await c.env.DB.prepare('SELECT id, label, url, note FROM release_assets WHERE release_id = ? ORDER BY rowid').bind(id).all()
  ).results ?? [];
  const project = await c.env.DB
    .prepare('SELECT id, name, tagline, color, repo, homepage, docs, links_label FROM projects WHERE id = ?')
    .bind(release.project_id as string)
    .first();
  const s = await settings(c.env);
  return c.json({ release: { ...(await buildRelease(release, s)), assets }, project });
});

publicRoutes.get('/recent', async (c) => {
  const limit = Math.min(Number(c.req.query('limit') || 12) || 12, 30);
  const releases = (
    await c.env.DB.prepare(
      `SELECT ${releaseCols}, p.id AS project_slug, p.name AS project_name, p.color
       FROM releases r JOIN projects p ON p.id = r.project_id
       WHERE r.hidden = 0 AND p.hidden = 0
       ORDER BY datetime(r.published_at) DESC, r.rowid DESC LIMIT ?`,
    )
      .bind(limit)
      .all()
  ).results ?? [];
  return c.json({ releases });
});

// ---- 评论/反馈 ----
publicRoutes.get('/comments', async (c) => {
  const project = str(c.req.query('project'), 60);
  const release = c.req.query('release') || '';
  const s = await settings(c.env);
  if (!project) return c.json({ comments: [] });
  const q = release
    ? c.env.DB.prepare(
        `SELECT id, gh_login, gh_name, gh_avatar, content, created_at FROM comments
         WHERE release_id = ? AND hidden = 0 ORDER BY datetime(created_at) ASC LIMIT 200`,
      ).bind(release)
    : c.env.DB.prepare(
        `SELECT id, gh_login, gh_name, gh_avatar, content, created_at FROM comments
         WHERE project_id = ? AND release_id IS NULL AND hidden = 0 ORDER BY datetime(created_at) ASC LIMIT 200`,
      ).bind(project);
  const comments = ((await q.all<{ gh_avatar: string }>().then((x) => x.results)) ?? []).map((cm) => ({
    ...cm,
    gh_avatar: mirrorAvatar(cm.gh_avatar, s),
  }));
  return c.json({ comments });
});

publicRoutes.post('/comments', async (c) => {
  const user = await ghUser(c);
  if (!user) return c.json({ error: '请先登录' }, 401);
  const body = await c.req.json().catch(() => ({} as Record<string, unknown>));
  const content = str(body.content, 2000);
  const projectId = str(body.project, 60);
  const releaseId = str(body.release, 60);
  if (content.length < 1) return c.json({ error: '内容为空' }, 400);

  const project = await c.env.DB.prepare('SELECT id FROM projects WHERE id = ?').bind(projectId).first();
  if (!project) return c.json({ error: '项目不存在' }, 404);
  const rel = releaseId
    ? await c.env.DB.prepare('SELECT id FROM releases WHERE id = ? AND project_id = ? AND hidden = 0').bind(releaseId, projectId).first()
    : true;
  if (!rel) return c.json({ error: '版本不存在' }, 404);

  const last = await c.env.DB.prepare(
    `SELECT created_at, (SELECT COUNT(*) FROM comments WHERE gh_id = ? AND datetime(created_at) > datetime('now','-1 day')) AS day_count
     FROM comments WHERE gh_id = ? ORDER BY datetime(created_at) DESC LIMIT 1`,
  )
    .bind(user.id, user.id)
    .first<{ created_at: string; day_count: number }>();
  if (last) {
    if (Date.now() - Date.parse(last.created_at) < 10_000) return c.json({ error: '发布太快，请稍等片刻' }, 429);
    if (last.day_count >= 30) return c.json({ error: '今日评论次数已达上限' }, 429);
  }

  const id = newId();
  const created = nowIso();
  await c.env.DB.prepare(
    `INSERT INTO comments (id, project_id, release_id, gh_id, gh_login, gh_name, gh_avatar, content, hidden, created_at)
     VALUES (?,?,?,?,?,?,?,?,0,?)`,
  )
    .bind(id, projectId, releaseId || null, user.id, user.login, str(user.nickname || user.name, 80), isUrl(user.avatar) ? user.avatar : '', content, created)
    .run();
  return c.json({ comment: { id, gh_login: user.login, gh_name: user.nickname || user.name, gh_avatar: user.avatar, content, created_at: created } });
});

publicRoutes.delete('/comments/:id', async (c) => {
  const [user, admin] = [await ghUser(c), await isAdmin(c)];
  if (!user && !admin) return c.json({ error: '请先登录' }, 401);
  const id = str(c.req.param('id'), 60);
  const row = await c.env.DB.prepare('SELECT gh_id FROM comments WHERE id = ?').bind(id).first<{ gh_id: string }>();
  if (!row) return c.json({ error: '评论不存在' }, 404);
  if (!admin && row.gh_id !== user?.id) return c.json({ error: '无权删除' }, 403);
  await c.env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
  return c.json({ ok: true });
});
