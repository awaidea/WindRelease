-- 安装向导依赖的账号表（新库请先 0001）
-- releases.author / author_email / meta 与 projects.hidden 列由安装接口（/api/setup/install）以幂等 ALTER 注入，
-- 因为 SQLite 的 ADD COLUMN 不支持 IF NOT EXISTS。
CREATE TABLE IF NOT EXISTS admin_accounts (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  pw_salt TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
