// 全部最近更新（跨项目历史流，时间线样式）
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
      <div className="vtl cardbox">
        {(data?.releases ?? []).map((r) => (
          <div key={r.id} className="vtl-item" onClick={() => nav(`/project/${r.project_slug}/${r.id}`)}>
            <span className="ver">{r.project_name} {r.version}</span>
            <ChannelTag channel={r.channel} />
            <span className="ttl">{r.title || ''}</span>
            <span className="dt">{fmtDate(r.published_at)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
