// 首页：发行目录 + 最近更新侧栏
import { useState } from 'react';
import { Input, Spinner, Button } from '@fluentui/react-components';
import { ArrowRightRegular, CubeRegular, ClockRegular, SearchRegular } from '@fluentui/react-icons';
import { useApi } from '../api';
import { fmtDate } from '../common';
import { HtmlBlock } from '../common';

type PRow = { id: string; name: string; tagline: string; color: string; latest_version: string | null; release_count: number; updated_at: string };
type RRow = { id: string; version: string; project_slug: string; project_name: string; published_at: string; channel: string };

export function Home({ nav, cfg }: { nav: (to: string, replace?: boolean) => void; cfg: { site: { site_title: string; site_tagline: string; announcement: string } } | null }) {
  const { data: pj, loading } = useApi<{ projects: PRow[] }>('/api/public/projects');
  const { data: rc } = useApi<{ releases: RRow[] }>('/api/public/recent?limit=8');
  const [q, setQ] = useState('');

  const list = (pj?.projects ?? []).filter(
    (p) => !q || `${p.name} ${p.tagline} ${p.id}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <>
      <section className="hero">
        <h1>{cfg?.site?.site_title || 'WindRelease'}</h1>
        <p>{cfg?.site?.site_tagline || '项目发行目录与发行说明'}</p>
        {cfg?.site?.announcement && <div className="notice"><HtmlBlock source={cfg.site.announcement} /></div>}
      </section>

      <div className="home-grid">
        <section>
          <div className="sec-title"><CubeRegular /> 项目目录 <span className="muted">({list.length})</span></div>
          <div className="searchbar">
            <Input contentBefore={<SearchRegular />} placeholder="搜索项目…" value={q} onChange={(_e, d) => setQ(d.value)} />
          </div>
          {loading && <div className="empty"><Spinner size="small" /></div>}
          {!loading && list.length === 0 && <div className="empty">暂无项目</div>}
          <div className="pgrid">
            {list.map((p) => (
              <a className="pcard" key={p.id} href={`/project/${p.id}`} onClick={(e) => { e.preventDefault(); nav(`/project/${p.id}`); }}>
                <span className="bar" style={{ background: p.color || '#0f6cbd' }} />
                <h3>
                  {p.name}
                  {p.latest_version && <span className="vchip">v{p.latest_version}</span>}
                </h3>
                <div className="tag">{p.tagline}</div>
                <div className="meta">
                  <span>{p.release_count} 个版本</span>
                  <span>·</span>
                  <span>更新于 {fmtDate(p.updated_at)}</span>
                  <ArrowRightRegular style={{ marginLeft: 'auto' }} />
                </div>
              </a>
            ))}
          </div>
        </section>

        <aside className="side">
          <div className="sec-title"><ClockRegular /> 最近更新</div>
          <div className="cardbox rlist">
            {(rc?.releases ?? []).map((r) => (
              <a key={r.id} href={`/${r.project_slug}`} onClick={(e) => { e.preventDefault(); nav(`/project/${r.project_slug}/${r.id}`); }}>
                <span className="vchip">{r.version}</span>
                <span className="pn">{r.project_name}</span>
                <time>{fmtDate(r.published_at)}</time>
              </a>
            ))}
            {!loading && (rc?.releases.length ?? 0) === 0 && <div className="empty">暂无发行记录</div>}
          </div>
          <div style={{ marginTop: 14 }}>
            <Button appearance="outline" size="small" onClick={() => nav('/releases')}>查看全部更新 →</Button>
          </div>
        </aside>
      </div>
    </>
  );
}
