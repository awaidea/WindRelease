// 全部最近更新（跨项目历史流）
import { Spinner } from '@fluentui/react-components';
import { ChannelTag, fmtDate } from '../common';
import { useApi } from '../api';
import type { Route } from '../App';

type Row = {
  id: string; version: string; title: string; channel: string; published_at: string; hidden: number;
  project_slug: string; project_name: string; color: string;
};

export function RecentPage({ nav }: { nav: Route['nav'] }) {
  const { data, loading } = useApi<{ releases: Row[] }>('/api/public/recent?limit=30');
  return (
    <section style={{ marginTop: 24 }}>
      <div className="sec-title">完整更新历史</div>
      {loading && <div className="empty"><Spinner size="small" /></div>}
      {!loading && (data?.releases.length ?? 0) === 0 && <div className="empty">暂无发行记录。</div>}
      <div className="rlist cardbox">
        {(data?.releases ?? []).map((r) => (
          <a key={r.id} href="#" onClick={(e) => { e.preventDefault(); nav(`/project/${r.project_slug}/${r.id}`); }}>
            <span className="bar" style={{ background: r.color, width: 4, height: 34, borderRadius: 3, position: 'static' }} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: '1 1 auto', minWidth: 0 }}>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <b style={{ fontSize: 14 }}>{r.project_name} v{r.version}</b>
                {!r.title ? null : <span className="muted">{r.title}</span>}
                <ChannelTag channel={r.channel} />
              </span>
              <time className="muted">发布于 {fmtDate(r.published_at)}</time>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
