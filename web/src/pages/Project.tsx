// 项目页：最新/历史版本时间线、发行说明、资产链接、发行者、自定义项、访客评论
import { useEffect, useMemo, useState } from 'react';
import { Button, Spinner, TabList, Tab, Avatar } from '@fluentui/react-components';
import { ArrowDownloadRegular, BookRegular, ClipboardRegular, CubeRegular, OpenRegular } from '@fluentui/react-icons';
import { api, useApi, type Session } from '../api';
import { ChannelTag, Md, ProjectAvatar, fmtDate } from '../common';
import { Comments } from '../components';

type Rel = { id: string; version: string; title: string; channel: string; published_at: string; assets: { label: string; url: string; note: string }[]; comment_count: number; notes?: string; author?: string; author_email?: string; author_avatar?: string; meta?: { label: string; value: string }[] };
type Proj = {
  id: string; name: string; tagline: string; description: string; color: string; links_label: string;
  repo: string; homepage: string; docs: string; updated_at: string;
};
type Detail = { release: Rel & { notes: string }; project: Proj };

export function ProjectPage({ slug, releaseId, nav, session }: { slug: string; releaseId?: string; nav: (t: string, r?: boolean) => void; session: Session | null }) {
  const { data, loading, error } = useApi<{ project: Proj; releases: Rel[] }>(`/api/public/projects/${slug}`);
  const [tab, setTab] = useState<'release' | 'feedback'>('release');
  const [detail, setDetail] = useState<Record<string, Detail>>({});
  const releases = data?.releases ?? [];
  const sel = useMemo(
    () => releases.find((r) => r.id === releaseId) ?? releases[0] ?? null,
    [releases, releaseId],
  );

  useEffect(() => {
    const id = sel?.id;
    if (!id || detail[id]) return;
    api.get<Detail>(`/api/public/releases/${id}`).then((d) => setDetail((m) => ({ ...m, [id]: d }))).catch(() => {});
  }, [sel?.id, detail]);

  if (loading) return <div className="empty"><Spinner size="medium" /></div>;
  if (error || !data?.project) return <div className="empty">{error || '项目不存在'} · <a href="#" onClick={(e) => { e.preventDefault(); nav('/'); }}>返回首页</a></div>;

  const p = data.project;
  const full = sel ? detail[sel.id]?.release ?? { ...sel, notes: '' } : null;
  const curId = sel?.id;

  return (
    <>
      <div className="proj-head">
        <ProjectAvatar name={p.name} color={p.color} />
        <div style={{ minWidth: 240 }}>
          <h1 style={{ margin: 0, fontSize: 22 }}>{p.name}</h1>
          <div className="muted" style={{ marginTop: 4 }}>{p.tagline}</div>
        </div>
        <div className="proj-links">
          {p.homepage && <Button size="small" icon={<OpenRegular />} as="a" href={p.homepage} target="_blank">{p.links_label || '项目主页'}</Button>}
          {p.repo && <Button size="small" icon={<ClipboardRegular />} as="a" href={p.repo} target="_blank">源代码</Button>}
          {p.docs && <Button size="small" icon={<BookRegular />} as="a" href={p.docs} target="_blank">文档</Button>}
        </div>
      </div>

      {p.description && (
        <div className="detail-card" style={{ padding: '16px 20px', marginBottom: 18 }}>
          <Md text={p.description} />
        </div>
      )}

      <TabList selectedValue={tab} onTabSelect={(_e, d) => setTab(d.value as 'release' | 'feedback')}>
        <Tab value="release" icon={<CubeRegular />}>发行版本</Tab>
        <Tab value="feedback" icon={<ClipboardRegular />}>项目反馈</Tab>
      </TabList>

      {tab === 'release' ? (
        <div className="proj-grid">
          <aside className="cardbox">
            <div className="sec-title" style={{ marginTop: 8 }}>更新历史 <span className="muted">({releases.length})</span></div>
            <div className="vtl">
              {releases.map((r, i) => (
                <div key={r.id} className={`vtl-item${r.id === curId ? ' sel' : ''}`} onClick={() => nav(`/project/${slug}/${r.id}`)}>
                  <span className="ver">{r.version}</span>
                  <ChannelTag channel={r.channel} />
                  {i === 0 && <span className="vchip" style={{ background: 'color-mix(in srgb, #22c55e 16%, transparent)', color: '#15803d' }}>最新</span>}
                  <span className="ttl">{r.title || ''}</span>
                  <span className="dt">{fmtDate(r.published_at)}</span>
                </div>
              ))}
              {releases.length === 0 && <div className="empty">暂无发行版本</div>}
            </div>
          </aside>

          <section className="detail-card">
            {!full ? (
              <div className="empty">尚无发行版本。</div>
            ) : (
              <>
                <div className="detail-head">
                  <h2>v{full.version}</h2>
                  <ChannelTag channel={full.channel} />
                  <span className="sub">{full.title || ''}</span>
                  <span className="sub">· {fmtDate(full.published_at)}</span>
                </div>
                {(full.author || full.author_avatar) && (
                  <div className="author-row">
                    <Avatar size={24} image={{ src: full.author_avatar || undefined }} name={full.author || '?'} />
                    <span>发行者 <b>{full.author || '—'}</b></span>
                  </div>
                )}
                {(full.meta?.length ?? 0) > 0 && (
                  <div className="meta-chips">
                    {(full.meta ?? []).map((m, i) => (
                      <span className="chip" key={i} title={m.value}>
                        <b>{m.label}</b>
                        <code>{m.value}</code>
                      </span>
                    ))}
                  </div>
                )}
                {full.assets.length > 0 && (
                  <div className="assets">
                    {full.assets.map((a, i) => (
                      <a className="asset" key={i} href={a.url} target="_blank" rel="noreferrer">
                        <ArrowDownloadRegular style={{ fontSize: 20, color: 'var(--brand)' }} />
                        <span style={{ minWidth: 0 }}>
                          <div className="al">{a.label}</div>
                          {a.note ? <div className="au">{a.note}</div> : (
                            <div className="au">{(() => { try { return new URL(a.url).hostname; } catch { return a.url; } })()}</div>
                          )}
                        </span>
                      </a>
                    ))}
                  </div>
                )}
                {full.notes ? <Md text={full.notes} /> : <p className="muted">该版本未填写发行说明。</p>}

                <Comments project={slug} release={full.id} session={session} title={`v${full.version} 评论`} />
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="detail-card">
          <Comments project={slug} session={session} title="项目整体反馈" />
        </div>
      )}
    </>
  );
}
