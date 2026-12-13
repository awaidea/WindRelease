-- WindRelease 初始化 schema
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);

CREATE TABLE projects (
  id TEXT PRIMARY KEY,               -- slug（小写字母/数字/连字符）
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '', -- Markdown 项目简介
  repo TEXT NOT NULL DEFAULT '',
  homepage TEXT NOT NULL DEFAULT '',
  docs TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#0f6cbd',
  links_label TEXT NOT NULL DEFAULT '项目链接',   -- 外部主按钮文案
  require_assets INTEGER NOT NULL DEFAULT 0,     -- 发布版本时必须提供资产/资源链接
  hidden INTEGER NOT NULL DEFAULT 0,             -- 1 = 不在前台展示
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE releases (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  version TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  channel TEXT NOT NULL DEFAULT 'stable',
  notes TEXT NOT NULL DEFAULT '',    -- 发行说明（Markdown）
  published_at TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_releases_project ON releases (project_id, published_at DESC);

CREATE TABLE release_assets (
  id TEXT PRIMARY KEY,
  release_id TEXT NOT NULL REFERENCES releases(id),
  label TEXT NOT NULL,               -- 如 Windows x64 / macOS / 安装包 / 校验文件
  url TEXT NOT NULL,                 -- 资产/资源链接（GitHub Release 附件、CDN 直链等）
  note TEXT NOT NULL DEFAULT ''
);

CREATE INDEX idx_assets_release ON release_assets (release_id);

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  release_id TEXT,                   -- NULL = 项目级访客反馈
  gh_id TEXT NOT NULL,
  gh_login TEXT NOT NULL,
  gh_name TEXT NOT NULL DEFAULT '',
  gh_avatar TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  hidden INTEGER NOT NULL DEFAULT 0, -- 1 = 管理员隐藏
  created_at TEXT NOT NULL
);

CREATE INDEX idx_comments_release ON comments (release_id, created_at);
CREATE INDEX idx_comments_project ON comments (project_id, created_at);

INSERT INTO settings (key, value) VALUES
  ('site_title', 'WindRelease'),
  ('site_tagline', '项目发行目录与发行说明 —— 版本更新历史、下载资产与访客反馈，一站式发布中心。'),
  ('announcement', ''),
  ('footer', 'Powered by WindRelease · Cloudflare Workers + D1');
