// 站点骨架：安装检测、路由视图、动态图标/描述
import { useEffect, useState } from 'react';
import { Badge, Spinner } from '@fluentui/react-components';
import { ClockRegular, HomeRegular, LockClosedRegular } from '@fluentui/react-icons';
import { api, useApi, useRoute, type Session } from './api';
import { GhUserChip, HtmlBlock } from './common';
import { Home } from './pages/Home';
import { ProjectPage } from './pages/Project';
import { RecentPage } from './pages/Recent';
import { AdminPage } from './pages/Admin';
import { LoginPage } from './pages/Login';
import { InstallPage } from './pages/Install';

export type Route = { segs: string[]; nav: (to: string, replace?: boolean) => void };

export type SiteCfg = {
  site: { site_title: string; site_tagline: string; announcement: string; footer: string; site_icon: string; site_desc: string };
  oauth: { enabled: boolean; name: string };
  github_enabled: boolean;
  avatar_mirror?: string;
};

const DEFAULT_ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230f6cbd'/%3E%3Cpath d='M8 22l4-12 4 6 4-6 4 12' stroke='white' stroke-width='2.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

export default function App() {
  const [segs, nav] = useRoute();
  const [session, setSession] = useState<Session | null>(null);
  const [boot, setBoot] = useState<'loading' | 'installed' | 'fresh'>('loading');
  const { data: cfg, reload } = useApi<(SiteCfg & { site: SiteCfg['site'] }) | null>('/api/public/config');

  useEffect(() => {
    api
      .get<{ needs_setup: boolean }>('/api/setup/status')
      .then((s) => setBoot(s.needs_setup ? 'fresh' : 'installed'))
      .catch(() => setBoot('installed'));
  }, []);

  useEffect(() => {
    if (boot === 'fresh' && segs[0] !== 'install') nav('/install', true);
  }, [boot]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.get<Session>('/api/auth/session').then(setSession).catch(() => setSession(null));
  }, [segs.join('/'), boot]);

  useEffect(() => {
    if (!cfg) return;
    document.title = cfg.site.site_title || 'WindRelease';
    if (cfg.site.site_desc) {
      let m = document.querySelector('meta[name="description"]');
      if (!m) {
        m = document.createElement('meta');
        m.setAttribute('name', 'description');
        document.head.appendChild(m);
      }
      m.setAttribute('content', cfg.site.site_desc);
    }
    let link = (document.querySelector("link[rel='icon']") as HTMLLinkElement) || document.createElement('link');
    link.rel = 'icon';
    link.href = cfg.site.site_icon || DEFAULT_ICON;
    document.head.appendChild(link);
  }, [cfg]);

  if (boot === 'loading') return <div className="empty"><Spinner size="medium" /></div>;

  let view: React.ReactNode;
  if (segs[0] === 'install') view = <InstallPage done={() => { setBoot('installed'); reload(); nav('/admin'); }} />;
  else if (segs[0] === 'login') view = <LoginPage session={session} cfg={cfg} />;
  else if (segs[0] === 'admin') view = <AdminPage session={session} setSession={setSession} nav={nav} />;
  else if (segs[0] === 'project' && segs[1]) view = <ProjectPage slug={segs[1]} releaseId={segs[2]} nav={nav} session={session} oauth={cfg?.oauth?.enabled} />;
  else if (segs[0] === 'releases') view = <RecentPage nav={nav} />;
  else view = <Home nav={nav} cfg={cfg} />;

  const link = (to: string, label: string, icon: React.ReactNode, match: boolean) => (
    <a href={to} className={match ? 'active' : ''} onClick={(e) => { e.preventDefault(); nav(to); }}>{icon} {label}</a>
  );

  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-in">
          <a className="logo" href="/" onClick={(e) => { e.preventDefault(); nav('/'); }}>
            <img className="logo-img" src={cfg?.site?.site_icon || DEFAULT_ICON} alt="" />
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
        <div className="wrap"><HtmlBlock source={cfg?.site?.footer || ''} /></div>
      </footer>
    </>
  );
}
