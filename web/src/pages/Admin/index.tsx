// 管理后台壳：侧栏导航（登录入口已统一到 /login）
import { useState } from 'react';
import { Button, Spinner } from '@fluentui/react-components';
import {
  AppsListRegular, HomeRegular, HistoryRegular,
  SettingsRegular, CommentMultipleRegular, SignOutRegular,
} from '@fluentui/react-icons';
import { api, type Session } from '../../api';
import { PanelProjects } from './Projects';
import { PanelReleases } from './Releases';
import { PanelComments } from './Comments';
import { PanelSettings } from './Settings';
import { Overview } from './Overview';

const NAV_ITEM = 'adminnav-item';

const TABS = [
  { id: 'overview', label: '概览', icon: <HomeRegular /> },
  { id: 'projects', label: '项目管理', icon: <AppsListRegular /> },
  { id: 'releases', label: '版本发行', icon: <HistoryRegular /> },
  { id: 'comments', label: '评论审核', icon: <CommentMultipleRegular /> },
  { id: 'settings', label: '站点配置', icon: <SettingsRegular /> },
];

export function AdminPage({ session, setSession }: { session: Session | null; setSession: (s: Session | null) => void; nav?: (t: string) => void }) {
  const [tab, setTab] = useState('overview');
  if (session === null) return <div className="empty"><Spinner size="medium" label="加载中…" /></div>;
  if (!session.admin) return <div className="empty">请从统一登录入口登录管理员</div>;
  return (
    <div className="admin-layout">
      <nav className="admin-nav">
        {TABS.map((t) => (
          <button key={t.id} className={`${NAV_ITEM}${tab === t.id ? ' cur' : ''}`} onClick={() => setTab(t.id)} title={t.label}>
            {t.icon} <span className="hide-when-narrow">{t.label}</span>
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button className={NAV_ITEM} onClick={async () => { await api.post('/api/auth/admin/logout'); setSession(await api.get<Session>('/api/auth/session')); }}>
          <SignOutRegular /> <span className="hide-when-narrow">退出登录</span>
        </button>
      </nav>
      <section>
        {tab === 'overview' && <Overview navTab={setTab} />}
        {tab === 'projects' && <PanelProjects />}
        {tab === 'releases' && <PanelReleases />}
        {tab === 'comments' && <PanelComments />}
        {tab === 'settings' && <PanelSettings />}
      </section>
    </div>
  );
}
