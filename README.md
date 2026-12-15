# WindRelease

**项目发行目录 + 发行说明** 一体化站点。运行于 Cloudflare Workers，数据存 **D1 (SQLite)**，前端使用 **Fluent UI (v9)**（含 Fluent 图标）。

- 线上地址：https://105072.xyz
- 管理后台：https://105072.xyz/admin （邮箱 + 密码鉴权，账号由安装向导写入 D1）
- 访客评论 / 项目反馈：访客统一在 `/login` 用 **OAuth2（默认 GitHub，可自定义提供商）** 登录署名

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

### 访客反馈 / 评论（OAuth2）
- 访客通过 **OAuth2 统一登录页 `/login`** 登录署名后才能评论（默认 GitHub，可在后台换成任意自定义提供商）；身份存于服务端 HMAC 签名的 30 天 Cookie，Worker 不落库 access token。
- 评论分两类：某个版本的评论、以及项目整体反馈（「项目反馈」标签页）。
- 防刷限制：同一用户 10 秒最多 1 条、每日最多 30 条；内容上限 2000 字符。
- 用户可删除自己的评论；管理员可在后台「评论审核」中隐藏/恢复/删除任意评论。

### 管理后台（`/admin`）
- 邮箱 + 密码登录；管理员账号由 **`/install` 安装向导**创建并存储在 D1（加盐 SHA-256，恒定时间比较防时序攻击）。
- 会话为 7 天 HMAC 签名 Cookie（密钥 `secret_key` 由安装生成存 D1），退出即清除；支持在站点配置中修改密码。
- 面板：概览统计、项目管理（增删改 / 隐藏 / 主题色 / 资产强制开关 / 排序）、版本发行（资产链接 + 发行者 + 自定义项编辑器）、评论审核、站点配置（外观 / OAuth2 凭证 / 头像源）。
- 删除项目级联清除其版本、资产与评论。

### 站点配置
站点名称、首页标语、公告条、页脚文案、Logo 等均存于 D1 `settings` 表，后台「站点配置」面板即改即生效，无需重新部署。

## 主题 / 登录 / 多提供商 / 全站 Logo

- **主题系统（可导入/导出 JSON）**：后台「站点配置 · 主题系统」支持主题色、默认明暗（跟随系统/浅/深）、首页卡片风格（柔和/描边/投影/扁平）、卡片背景、首页横幅背景、全站背景（颜色或图片 URL）、全站字体 + 字体 CSS(@import)、自定义 CSS、自定义 JS。一键「导出/导入主题 JSON」，可直接分享整套外观。
- **全站自定义 Logo**：`site_icon`（方形，favicon + 品牌方形位）与 `site_logo`（横版，配置后顶栏直接以它呈现并隐藏文字，登录页横幅/安装页头部同样替换）；`SiteBrand` 统一降级链：横版 Logo → 方形图标 → 内置 W 标记。全部在「站点配置」填 URL（支持 data:URI）。
- **统一登录入口 `/login`**：访客 OAuth 与管理员邮箱密码（仅限管理员）合并为同一页面 Tab；后台未登录自动落到管理员 Tab。
- **多 OAuth2 提供商**：后台可增删改最多 8 个（GitHub/Gitea/GitLab 自建等），独立端点、scope、profile 模板与 userinfo 字段映射；登录页逐一列出；旧 `oauth_*`/env 配置自动并入。
- **昵称体系**：所有登录身份（含管理员）登录后引导设置昵称（可随时在头像菜单修改）；评论展示优先昵称；管理员昵称存 `settings.admin_nickname`，访客昵称写入签名 Cookie。
- **右上角头像区**：登录用户（含管理员）在顶栏展示头像（管理员 Gravatar、访客 OAuth 头像 + 镜像前缀），点开：修改昵称 / 切换深浅色（localStorage）/ 进入管理后台（管理员）/ 退出登录。
- **更新时间线**：项目页侧栏与 `/releases` 页为垂直时间线（轴线 + 节点圆点 + 选中态）。
- **响应式与吸底**：≤820px 顶栏导航与后台侧栏自动收起文字只留图标；页脚始终吸底（flex 撑满视口）。

## 安装与初始化（安装向导）

后台管理员不再依赖环境变量：首次访问站点会自动跳转到 **`/install` 安装向导**，一次完成：

1. **数据库注入**：幂等创建 `settings / admin_accounts / projects / releases / release_assets / comments` 表与索引，并为旧库补齐新增列；
2. **管理员账号**：邮箱 + 密码（加盐 SHA-256）写入 D1；
3. **站点初始化**：站点名称 / 描述 / 图标写入 `settings`；
4. **OAuth 凭证**：可当场填入或跳过（后台随时可改，支持任意 OAuth2 提供商）；
5. 生成随机 `secret_key` 存 D1（环境变量 `SESSION_SECRET` 优先时除外）。

安装完成后安装接口返回 403，重置需手动清空 `admin_accounts`。

## 开发与部署

```bash
npm install
npm run build                 # Vite 构建 SPA → dist/
npx wrangler d1 migrations apply windrelease --local
npx wrangler dev              # 本地联调（可选 .dev.vars）
npx wrangler d1 migrations apply windrelease --remote
npx wrangler deploy           # 部署并通过自定义域 105072.xyz 上线
# 打开 https://105072.xyz 自动进入 /install 安装向导完成初始化
```

## 环境变量（全部可选，仅作旧部署兼容 / 覆盖）

| 变量 | 说明 |
| --- | --- |
| `SESSION_SECRET` | 存在时优先于安装向导生成的会话签名密钥 |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | 旧部署兼容：D1 管理员不存在时仍可用其登录 |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | 旧部署兼容：自动并入为名为 GitHub 的提供商 |

GitHub OAuth App 回调地址：`https://105072.xyz/gh/callback`（多提供商共用，`?p=<id>` 透传）。

## 目录结构

```
src/            Hono worker（setup / admin / public / auth / 多 OAuth2 / 主题）
web/            React SPA（Fluent UI：发行目录、时间线、统一登录、安装向导、后台含主题工作室）
migrations/     D1 schema
wrangler.toml   D1 绑定、静态资源、run_worker_first、自定义域路由
```
