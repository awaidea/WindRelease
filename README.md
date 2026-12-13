# WindRelease

**项目发行目录 + 发行说明** 一体化站点。运行于 Cloudflare Workers，数据存 **D1 (SQLite)**，前端使用 **Fluent UI (v9)**（含 Fluent 图标）。

- 线上地址：https://105072.xyz
- 管理后台：https://105072.xyz/admin （邮箱 + 密码鉴权，凭据来自环境变量）
- 访客评论 / 项目反馈：使用 **GitHub OAuth** 登录署名

## 功能

- 多项目管理：发行目录（首页卡片 + 搜索）
- 版本发行：版本号、频道（stable/beta/alpha/rc/lts/nightly）、Markdown 发行说明、发布日期
- 资产/资源链接：每个版本可挂任意数量下载链接（label + url + 备注）；可按项目开启「发行新版本时必须提供资产链接」
- 历史更新：项目页时间线完整历史 + 跨项目「最近更新」流，任意历史版本可再编辑
- 访客反馈/评论：版本级评论 + 项目级反馈，防自刷限速，管理员可隐藏/删除（审核台）
- 站点配置：标题、标语、公告、页脚（存于 D1 settings 表）
- 鉴权：管理员邮箱/密码（环境变量，恒定时间比较，7 天 HMAC 会话 Cookie）；GitHub OAuth 身份 30 天签名 Cookie（不落库 token）

## 技术栈

Cloudflare Workers + Workers Static Assets + D1 + Hono 4 + React 18 + @fluentui/react-components 9 + Vite 5 + TypeScript。

## 开发与部署

```bash
npm install
npm run build                 # Vite 构建 SPA → dist/
npx wrangler d1 migrations apply windrelease --local
npx wrangler dev              # 本地联调（.dev.vars 提供本地环境变量）
npx wrangler d1 migrations apply windrelease --remote
npx wrangler deploy           # 部署并通过自定义域 105072.xyz 上线
```

## 环境变量（Cloudflare Secrets）

| 变量 | 说明 |
| --- | --- |
| `ADMIN_EMAIL` | 后台管理员邮箱 |
| `ADMIN_PASSWORD` | 后台管理员密码 |
| `SESSION_SECRET` | 会话/身份 Cookie 的 HMAC 签名密钥 |
| `GITHUB_CLIENT_ID` | GitHub OAuth App Client ID（访客评论登录用）|
| `GITHUB_CLIENT_SECRET` | GitHub OAuth App Client Secret |

GitHub OAuth App 回调地址设置为：`https://105072.xyz/gh/callback`（Homepage 可填 `https://105072.xyz`），Scope 仅需 `read:user`。未配置时访客评论区会自动降级为提示，不影响其余功能。

```bash
printf 'xxx' | npx wrangler secret put ADMIN_EMAIL
printf 'xxx' | npx wrangler secret put ADMIN_PASSWORD
printf 'xxx' | npx wrangler secret put SESSION_SECRET
printf 'Iv1.xxx' | npx wrangler secret put GITHUB_CLIENT_ID
printf 'xxx' | npx wrangler secret put GITHUB_CLIENT_SECRET
```

## 目录结构

```
src/            Hono worker（API：admin / public / auth / GitHub OAuth）
web/            React SPA（Fluent UI：发行目录、项目页、评论、管理后台）
migrations/     D1 schema（settings / projects / releases / release_assets / comments）
wrangler.toml   D1 绑定、静态资源、run_worker_first、自定义域路由
```
