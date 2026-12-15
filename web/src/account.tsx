// 右上角账号区：头像 + 菜单（改昵称 / 深浅色切换 / 进入后台 / 退出登录）
import { useEffect, useRef, useState } from 'react';
import { Avatar, Button } from '@fluentui/react-components';
import {
  ArrowEnterRegular, ArrowExitRegular, CheckmarkRegular, EditRegular,
  WeatherMoonRegular, WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { api, type Session } from './api';

export type Profile = {
  kind: 'admin' | 'user';
  name: string;
  avatar: string;
  provider?: string;
  login?: string;
  profile_url?: string;
  nickname?: string;
};

export function AccountMenu({
  session, onUpdated, dark, onToggleDark, nav,
}: {
  session: Session | null;
  onUpdated: () => void;
  dark: boolean;
  onToggleDark: () => void;
  nav: (to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const p = session?.profile as unknown as Profile | undefined;

  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  const saveNick = async () => {
    if (!nick.trim()) return;
    setBusy(true);
    try {
      await api.post('/api/auth/nickname', { nickname: nick.trim() });
      setEditing(false);
      setOpen(false);
      onUpdated();
    } finally {
      setBusy(false);
    }
  };
  const logout = async () => {
    const paths = ['/api/auth/admin/logout', '/gh/logout'];
    await Promise.allSettled(paths.map((p2) => fetch(p2, { method: 'POST', credentials: 'same-origin' })));
    setOpen(false);
    onUpdated();
    nav('/');
  };

  if (!session?.admin && !session?.user) {
    return (
      <Button appearance="subtle" size="small" icon={<ArrowEnterRegular />} as="a" href={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>
        <span className="hide-when-narrow">登录</span>
      </Button>
    );
  }

  const displayName = p?.name || '已登录';
  return (
    <div className="acct" ref={box}>
      <button className="acct-btn" onClick={() => setOpen(!open)} title={displayName}>
        <Avatar size={28} image={p?.avatar ? { src: p.avatar } : undefined} name={displayName} />
      </button>
      {open && (
        <div className="acct-menu">
          <div className="acct-head">
            <Avatar size={36} image={p?.avatar ? { src: p.avatar } : undefined} name={displayName} />
            <div className="acct-id">
              <b>{displayName}</b>
              <span className="muted">{session.admin ? '管理员' : `${p?.provider || ''} 访客`}{p?.login ? ` · ${p.login}` : ''}</span>
            </div>
          </div>
          {editing ? (
            <div className="acct-nick">
              <input
                className="fluentsel"
                autoFocus
                maxLength={24}
                value={nick}
                placeholder="输入新昵称"
                onChange={(e) => setNick(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && saveNick()}
              />
              <Button size="small" appearance="primary" icon={<CheckmarkRegular />} disabled={busy} onClick={saveNick}>存</Button>
            </div>
          ) : (
            <button className="acct-item" onClick={() => { setNick(p?.name === '管理员' ? '' : p?.name || ''); setEditing(true); }}>
              <EditRegular /> 修改昵称
            </button>
          )}
          <button className="acct-item" onClick={onToggleDark}>
            {dark ? <WeatherSunnyRegular /> : <WeatherMoonRegular />} {dark ? '切换浅色模式' : '切换深色模式'}
          </button>
          {session.admin && (
            <button className="acct-item" onClick={() => { setOpen(false); nav('/admin'); }}>
              <ArrowEnterRegular /> 进入管理后台
            </button>
          )}
          <button className="acct-item danger" onClick={logout}>
            <ArrowExitRegular /> 退出登录
          </button>
        </div>
      )}
    </div>
  );
}
