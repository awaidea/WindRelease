// WindRelease — Cloudflare Worker 入口
// 静态资源（Fluent UI SPA）由 Workers Assets 提供，SPA fallback 兜底路由；
// /api/* 与 /gh/* 由本 Worker 处理（run_worker_first），数据存 D1。
import { Hono } from 'hono';
import type { Env } from './types';
import { authRoutes, ghRoutes } from './auth-routes';
import { adminRoutes } from './admin';
import { publicRoutes } from './public';
import { setupRoutes } from './setup';

const app = new Hono<{ Bindings: Env }>();

app.use('/api/*', async (c, next) => {
  await next();
  const v = c.res.headers.get('Content-Type');
  if (v && v.includes('application/json')) c.res.headers.set('Cache-Control', 'no-store');
});

app.route('/api/setup', setupRoutes);
app.route('/api/auth', authRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/public', publicRoutes);
app.route('/gh', ghRoutes);

app.get('/api/health', (c) => c.json({ ok: true, name: 'windrelease' }));

app.notFound((c) => c.json({ error: '接口不存在' }, 404));
app.onError((err, c) => {
  console.error('windrelease error:', err?.message);
  return c.json({ error: '服务器错误，请稍后重试' }, 500);
});

export default app;
