// 后台概览：统计 + 最近发行
import { Button, Spinner } from '@fluentui/react-components';
import { useApi } from '../../api';
import { fmtDate } from '../../common';

export function Overview({ navTab }: { navTab: (t: string) => void }) {
  const { data, loading } = useApi<{
    stats: { projects: number; releases: number; comments: number; pendingHidden: number };
    recent: { id: string; version: string; project_slug: string; project_name: string; published_at: string }[];
  }>('/api/admin/overview');
  if (loading) return <div className="empty"><Spinner size="small" /></div>;
  const st = data?.stats;
  return (
    <>
      <div className="statrow">
        <div className="stat"><div className="n">{st?.projects ?? 0}</div><div className="l">项目数</div></div>
        <div className="stat"><div className="n">{st?.releases ?? 0}</div><div className="l">发行版本</div></div>
        <div className="stat"><div className="n">{st?.comments ?? 0}</div><div className="l">访客评论</div></div>
        <div className="stat"><div className="n">{st?.pendingHidden ?? 0}</div><div className="l">已隐藏评论</div></div>
      </div>
      <div className="sec-title">最近发行</div>
      <div className="cardbox rlist">
        {(data?.recent ?? []).map((r) => (
          <a key={r.id} href="#">
            <span className="vchip">{r.version}</span>
            <span className="pn">{r.project_name}</span>
            <time>{fmtDate(r.published_at)}</time>
          </a>
        ))}
        {(data?.recent.length ?? 0) === 0 && <div className="empty">还没有发行版本。</div>}
      </div>
      <div style={{ marginTop: 14, display: 'flex', gap: 8 }}>
        <Button appearance="primary" onClick={() => navTab('projects')}>管理项目</Button>
        <Button onClick={() => navTab('releases')}>发行新版本</Button>
      </div>
    </>
  );
}
