// 公共组件与工具：Markdown/HTML 渲染、频道标签、时间格式化、顶栏身份入口
import { useMemo } from 'react';
import { marked } from 'marked';
import { Avatar, Button, Tag, Tooltip } from '@fluentui/react-components';
import { ArrowExportRegular } from '@fluentui/react-icons';
import type { Session } from './api';

export function Md({ text }: { text?: string }) {
  const html = useMemo(() => (text ? (marked.parse(text, { breaks: true, gfm: true }) as string) : ''), [text]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** 页脚/公告等后台字段：支持直接写 HTML */
export function HtmlBlock({ source, className }: { source?: string; className?: string }) {
  if (!source) return null;
  return <div className={className ?? 'htmlblock'} dangerouslySetInnerHTML={{ __html: source }} />;
}

const CHANNEL_LABELS: Record<string, string> = {
  stable: '稳定版',
  beta: 'Beta',
  alpha: 'Alpha',
  rc: 'RC',
  lts: 'LTS',
  nightly: 'Nightly',
};
const CHANNEL_COLORS: Record<string, 'informative' | 'warning' | 'severe' | 'brand' | 'important' | 'expanded'> = {
  stable: 'informative',
  beta: 'warning',
  alpha: 'severe',
  rc: 'important',
  lts: 'brand',
  nightly: 'expanded',
};

export function ChannelTag({ channel }: { channel?: string }) {
  const c = channel || 'stable';
  return (
    <Tag appearance="outline" color={CHANNEL_COLORS[c] ?? 'informative'} size="small">
      {CHANNEL_LABELS[c] ?? c}
    </Tag>
  );
}

export function fmtDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loginReturnUrl(): string {
  return `/login?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
}

export function ghLoginUrl(): string {
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  return `/gh/login?next=${next}`;
}

/** 顶栏身份入口 */
export function GhUserChip({ session }: { session: Session | null }) {
  if (session?.user) {
    const u = session.user;
    return (
      <a className="gh-chip" href={`https://github.com/${u.login}`} target="_blank" rel="noreferrer">
        <Avatar size={24} image={{ src: u.avatar }} name={u.login} />
        <span>{u.login}</span>
        <Button
          appearance="subtle" size="small" className="linklink"
          onClick={async (e) => { e.preventDefault(); await fetch('/gh/logout', { method: 'POST', credentials: 'same-origin' }); location.reload(); }}
        >
          退出
        </Button>
      </a>
    );
  }
  return (
    <Tooltip relationship="description" content="访客 OAuth 登录（评论署名）">
      <Button appearance="subtle" size="small" icon={<ArrowExportRegular />} as="a" href={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}>
        登录
      </Button>
    </Tooltip>
  );
}

export function ProjectAvatar({ name, color, size = 52 }: { name: string; color?: string; size?: number }) {
  return (
    <div className="icon" style={{ background: color || '#0f6cbd', width: size, height: size, fontSize: size * 0.42 }}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </div>
  );
}
