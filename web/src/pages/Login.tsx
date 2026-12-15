// 统一登录页（全新实现）：OAuth 访客登录 + 管理员邮箱密码登录 合并入口，登录后昵称引导
import { useEffect, useMemo, useState } from 'react';
import { Button, Divider, Field, Input, Spinner, Tab, TabList } from '@fluentui/react-components';
import { ArrowEnterRegular, ArrowRightRegular, LockClosedRegular, PeopleRegular } from '@fluentui/react-icons';
import { api, type Session } from '../api';
import type { SiteCfg } from '../App';

type Props = {
  cfg: SiteCfg | null;
  session: Session | null;
  refresh: () => void;
  nav: (to: string, replace?: boolean) => void;
  forceAdmin?: boolean;
  tab?: 'oauth' | 'admin';
};

const ERRORS: Record<string, string> = {
  unconfigured: '站点尚未配置 OAuth 提供商，可先在「后台 · 站点配置」添加。',
  badstate: '登录校验失败（state 不匹配），请重试。',
  failed: '第三方登录未完成，请重试或联系管理员。',
};

function nextPath(): string {
  const q = new URLSearchParams(window.location.search);
  const n = q.get('next') || '';
  return n.startsWith('/') && !n.startsWith('//') ? n : '';
}

export function LoginPage({ cfg, session, refresh, nav, forceAdmin, tab }: Props) {
  const params = new URLSearchParams(window.location.search);
  const err = params.get('err') || '';
  const providers = cfg?.providers ?? [];
  const initial: 'oauth' | 'admin' = forceAdmin ? 'admin' : tab ?? ((params.get('tab') === 'admin' || !providers.length) ? 'admin' : 'oauth');
  const [mode, setMode] = useState<'oauth' | 'admin'>(initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [nick, setNick] = useState(session?.profile?.name === '管理员' ? '' : session?.profile?.name || '');

  // 管理员已登录：自动回到目标页/后台
  useEffect(() => {
    if (session?.admin && (forceAdmin || nextPath())) {
      nav(nextPath() || '/admin', true);
    }
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps

  const title = cfg?.site?.site_title || 'WindRelease';
  const isAdminLogged = Boolean(session?.admin);
  const userNeedNick = Boolean(session?.user && !session?.user?.nickname);

  const login = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/api/auth/admin/login', { email, password });
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const saveNick = async () => {
    if (!nick.trim()) return;
    setBusy(true);
    try {
      await api.post('/api/auth/nickname', { nickname: nick.trim() });
      refresh();
      nav(nextPath() || '/', true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ghHref = useMemo(
    () => (id: string) => `/gh/login?p=${encodeURIComponent(id)}&next=${encodeURIComponent(nextPath() || location.pathname + location.search)}`,
    [],
  );

  if (isAdminLogged) {
    return (
      <div className="lgx-card">
        <div className="lgx-banner"><span className="logo-mark">W</span><b>{title}</b></div>
        <div className="lgx-body center-col">
          <h2>管理员已登录</h2>
          <Button appearance="primary" size="large" icon={<ArrowEnterRegular />} onClick={() => nav('/admin')}>进入管理后台</Button>
          <Button appearance="subtle" onClick={() => nav(nextPath() || '/')}>返回{nextPath() ? '原页面' : '首页'}</Button>
        </div>
      </div>
    );
  }

  if (userNeedNick) {
    return (
      <div className="lgx-card">
        <div className="lgx-banner"><span className="logo-mark">W</span><b>{title}</b></div>
        <div className="lgx-body center-col">
          <h2>设置昵称</h2>
          <p className="muted">以 {session?.profile?.provider} 账户 {session?.user?.login} 登录成功，给自己起个展示昵称（之后可随时修改）。</p>
          <Field label="昵称" style={{ width: '100%' }}>
            <Input value={nick} maxLength={24} onChange={(_e, d) => setNick(d.value)} placeholder="如：-cat / 小明" onKeyDown={(e) => e.key === 'Enter' && saveNick()} />
          </Field>
          {error && <div className="lgx-err">{error}</div>}
          <Button appearance="primary" disabled={busy || !nick.trim()} onClick={saveNick} icon={busy ? <Spinner size="tiny" /> : undefined}>保存并继续</Button>
          <Button appearance="subtle" onClick={() => nav(nextPath() || '/')}>暂时跳过</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="lgx-card">
      <div className="lgx-banner">
        <span className="logo-mark">W</span>
        <b>{title}</b>
        <p>{cfg?.site?.site_tagline || '项目发行目录与发行说明'}</p>
      </div>
      <div className="lgx-body">
        {err && <div className="lgx-err">{ERRORS[err] || err}</div>}
        <TabList selectedValue={mode} size="small" onTabSelect={(_e, d) => setMode(d.value as 'oauth' | 'admin')}>
          <Tab value="oauth" icon={<PeopleRegular />}>访客登录</Tab>
          <Tab value="admin" icon={<LockClosedRegular />}>管理员</Tab>
        </TabList>

        {mode === 'oauth' ? (
          providers.length ? (
            <div className="lgx-oauth">
              {providers.map((p) => (
                <Button key={p.id} appearance="outline" size="large" className="lgx-prov" as="a" href={ghHref(p.id)}>
                  使用 {p.name} 账户继续 <ArrowRightRegular />
                </Button>
              ))}
              <p className="muted center">授权仅用于评论与反馈署名，本站不存储你的第三方令牌。</p>
            </div>
          ) : (
            <p className="muted center">尚未配置任何 OAuth 提供商。管理员可登录后在「站点配置 · OAuth 提供商」中添加。</p>
          )
        ) : (
          <div className="lgx-admin">
            <Field label="管理员邮箱"><Input type="email" value={email} onChange={(_e, d) => setEmail(d.value)} placeholder="admin@example.com" /></Field>
            <Field label="密码"><Input type="password" value={password} onChange={(_e, d) => setPassword(d.value)} /></Field>
            {error && <div className="lgx-err">{error}</div>}
            <Button appearance="primary" className="lgx-submit" onClick={login} disabled={busy || !email || !password} icon={busy ? <Spinner size="tiny" /> : undefined}>
              登录管理后台
            </Button>
            <p className="muted center">邮箱密码仅管理员可用；访客请使用左侧 OAuth 登录。</p>
          </div>
        )}
        <Divider />
        <div className="center-col">
          <Button appearance="subtle" size="small" onClick={() => nav(nextPath() || '/')}>暂不登录，先去逛逛</Button>
        </div>
      </div>
    </div>
  );
}
