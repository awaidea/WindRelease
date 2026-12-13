# WindRelease

**项目发行目录 + 发行说明** 一体化站点。运行于 Cloudflare Workers，数据存 **D1 (SQLite)**，前端使用 **Fluent UI (v9)**（含 Fluent 图标）。

- 线上地址：https://105072.xyz
- 管理后台：https://105072.xyz/admin （邮箱 + 密码鉴权，凭据来自环境变量）
- 访客评论 / 项目反馈：使用 **GitHub OAuth** 登录署名

## 功能

### 发行目录（首页）
以卡片形式展示全部项目：名称、简介、最新版本号、版本数量与更新时间，支持关键字搜索；右侧「最近更新」聚合展示跨项目的最新发行，可直达 `/releases` 完整历史流。

### 项目页与发行说明
每个项目有独立页面（`/project/<slug>`），左侧为按发布日期倒序的完整历史版本时间线，可任意点选回溯；右侧展示所选版本的频道标记（stable/beta/alpha/rc/lts/nightly）、发布日期、Markdown 排版的多行发行说明。项目头部支持自定义主题色与「项目主页 / 源代码 / 文档」外链按钮。

### 资产/资源链接
每个版本可挂任意条下载资源（名称 + URL + 备注/大小，最多 30 条，须为 http/https 链接），发行说明下方以下载卡片呈现。项目可选开启「发行新版本时必须提供资产/资源链接」：开启后，创建或编辑该项目的版本时若无任何资源链接会被服务端拒绝。

### 历史更新
- 版本号在项目内唯一，重复创建会被拒绝；历史版本可随时再编辑/隐藏/删除（保留完整更新记录）。
- 「暂不公开」的版本仅后台可见，便于把下一次发行当草稿预先编写。
- 首页「最近更新」与 `/releases` 提供跨项目时间线，删除版本时其评论自动降级为项目级反馈而不丢失。

### 访客反馈 / 评论（GitHub OAuth）
- 访客通过 GitHub OAuth（仅 `read:user` 权限）登录署名后才能评论；身份存于服务端 HMAC 签名的 30 天 Cookie，Worker 不落库 GitHub access token。
- 评论分两类：某个版本的评论、以及项目整体反馈（「项目反馈」标签页）。
- 防刷限制：同一用户 10 秒最多 1 条、每日最多 30 条；内容上限 2000 字符。
- 用户可删除自己的评论；管理员可在后台「评论审核」中隐藏/恢复/删除任意评论。
- OAuth 由环境变量 `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` 启用；未配置时评论区显示「评论功能暂未开放」，站点其余功能不受影响。

### 管理后台（`/admin`）
- 邮箱 + 密码登录，凭据只来自环境变量 `ADMIN_EMAIL` / `ADMIN_PASSWORD`（不落库、版本恒定时间比较防时序攻击）。
- 会话为 7 天 HMAC 签名 Cookie（密钥 `SESSION_SECRET`），退出即清除。
- 面板：概览统计、项目管理（增删改 / 隐藏 / 主题色 / 资产强制开关 / 排序）、版本发行（含资产编辑器）、评论审核、站点配置。
- 删除项目级联清除其版本、资产与评论。

### 站点配置
站点名称、首页标语、公告条、页脚文案存于 D1 `settings` 表（key/value），后台「站点配置」面板即改即生效，无需重新部署。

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
