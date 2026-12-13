// 管理后台壳：登录 + 侧栏导航
import { useState } from 'react';
import {
  Button, Field, Input, Spinner, Text,
} from '@fluentui/react-components';
import {
  AppsListRegular, HomeRegular, HistoryRegular,
  PersonRegular, SettingsRegular, CommentMultipleRegular, SignOutRegular,
} from '@fluentui/react-icons';
import { api, type Session } from '../../api';
import { PanelProjects } from './Projects';
import { PanelReleases } from './Releases';
import { PanelComments } from './Comments';
import { PanelSettings } from './Settings';
import { Overview } from './Overview';

const NAV_ITEM = 'adminnav-item';

function Login({ onSuccess }: { onSuccess: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.post('/api/auth/admin/login', { email, password });
      onSuccess();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <span className="logo-mark" style={{ width: 34, height: 34 }}>W</span>
        <div>
          <h2 style={{ margin: 0 }}>WindRelease 管理后台</h2>
          <Text size={200} style={{ color: '#4d5866' }}>使用环境变量配置的邮箱与密码登录</Text>
        </div>
      </div>
      <Field label="管理员邮箱">
        <Input value={email} onChange={(_e, d) => setEmail(d.value)} placeholder="admin@example.com" />
      </Field>
      <Field label="密码">
        <Input type="password" value={password} onChange={(_e, d) => setPassword(d.value)} />
      </Field>
      {err && <div style={{ color: '#a4262c', fontSize: 13, marginBottom: 8 }}>{err}</div>}
      <Button appearance="primary" style={{ width: '100%' }} onClick={submit} disabled={busy || !email || !password} icon={busy ? <Spinner size="tiny" /> : <PersonRegular />}>
        登录
      </Button>
    </div>
  );
}

const TABS = [
  { id: 'overview', label: '概览', icon: <HomeRegular /> },
  { id: 'projects', label: '项目管理', icon: <AppsListRegular /> },
  { id: 'releases', label: '版本发行', icon: <HistoryRegular /> },
  { id: 'comments', label: '评论审核', icon: <CommentMultipleRegular /> },
  { id: 'settings', label: '站点配置', icon: <SettingsRegular /> },
];

export function AdminPage({ session, setSession }: { session: Session | null; setSession: (s: Session | null) => void }) {
  const [tab, setTab] = useState('overview');
  if (session === null) return <div className="empty"><Spinner size="medium" label="加载中…" /></div>;
  if (!session.admin) {
    return (
      <Login
        onSuccess={async () => {
          setSession(await api.get<Session>('/api/auth/session'));
        }}
      />
    );
  }
  return (
    <div className="admin-layout">
      <nav className="admin-nav">
        {TABS.map((t) => (
          <button key={t.id} className={`${NAV_ITEM}${tab === t.id ? ' cur' : ''}`} onClick={() => setTab(t.id)}>
            {t.icon} {t.label}
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <button className={NAV_ITEM} onClick={async () => { await api.post('/api/auth/admin/logout'); setSession(await api.get<Session>('/api/auth/session')); }}>
          <SignOutRegular /> 退出登录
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
