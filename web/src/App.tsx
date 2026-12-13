// 站点骨架：顶栏 + 路由视图 + 页脚
import { useEffect, useState } from 'react';
import { Badge } from '@fluentui/react-components';
import { ClockRegular, HomeRegular, LockClosedRegular } from '@fluentui/react-icons';
import { api, useApi, useRoute, type Session } from './api';
import { GhUserChip } from './common';
import { Home } from './pages/Home';
import { ProjectPage } from './pages/Project';
import { RecentPage } from './pages/Recent';
import { AdminPage } from './pages/Admin';

export type Route = { segs: string[]; nav: (to: string, replace?: boolean) => void };

export default function App() {
  const [segs, nav] = useRoute();
  const [session, setSession] = useState<Session | null>(null);
  const { data: cfg } = useApi<{
    site: { site_title: string; site_tagline: string; announcement: string; footer: string };
    github_enabled: boolean;
    admin_configured: boolean;
  }>('/api/public/config');

  useEffect(() => {
    api.get<Session>('/api/auth/session').then(setSession).catch(() => setSession(null));
  }, [segs.join('/')]);

  useEffect(() => {
    if (cfg?.site?.site_title) document.title = `${cfg.site.site_title} · 项目发行中心`;
  }, [cfg]);

  let view: React.ReactNode;
  if (segs[0] === 'admin') view = <AdminPage session={session} setSession={setSession} />;
  else if (segs[0] === 'project' && segs[1]) view = <ProjectPage slug={segs[1]} releaseId={segs[2]} nav={nav} session={session} />;
  else if (segs[0] === 'releases') view = <RecentPage nav={nav} />;
  else view = <Home nav={nav} session={session} cfg={cfg} />;

  const link = (to: string, label: string, icon: React.ReactNode, match: boolean) => (
    <a href={to} className={match ? 'active' : ''} onClick={(e) => { e.preventDefault(); nav(to); }}>{icon} {label}</a>
  );

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <a className="logo" href="/" onClick={(e) => { e.preventDefault(); nav('/'); }}>
            <span className="logo-mark">W</span>
            <span>{cfg?.site?.site_title || 'WindRelease'}</span>
          </a>
          <nav className="nav">
            {link('/', '发行目录', <HomeRegular />, segs.length === 0)}
            {link('/releases', '最近更新', <ClockRegular />, segs[0] === 'releases')}
            {link('/admin', '管理后台', <LockClosedRegular />, segs[0] === 'admin')}
          </nav>
          <div className="topbar-right">
            {session?.admin && <Badge appearance="outline" color="brand">管理员</Badge>}
            <GhUserChip session={session} />
          </div>
        </div>
      </header>
      <main className="wrap">{view}</main>
      <footer className="footer">
        <div className="wrap" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <span>{cfg?.site?.footer || 'WindRelease'}</span>
        </div>
      </footer>
    </>
  );
}
