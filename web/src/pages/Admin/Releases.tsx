// 后台 · 版本发行面板（资产/资源链接 + 发行者 + 自定义项，支持历史版本编辑）
import { useEffect, useMemo, useState } from 'react';
import {
  Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle,
  Field, Input, Spinner, Switch, Textarea,
} from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { api, useApi } from '../../api';
import { ChannelTag, fmtDate } from '../../common';
import type { AdminProject } from './Projects';

type Asset = { label: string; url: string; note: string };
type Meta = { label: string; value: string };
type RelRow = {
  id: string; version: string; title: string; channel: string; notes: string;
  published_at: string; author: string; author_email: string; meta: string;
  hidden: number; asset_count: number; created_at: string;
};

const CHANNELS = ['stable', 'beta', 'alpha', 'rc', 'lts', 'nightly'];

export function PanelReleases() {
  const { data: pj } = useApi<{ projects: AdminProject[] }>('/api/admin/projects');
  const [slug, setSlug] = useState('');
  const { data: rp, loading, reload } = useApi<{ releases: RelRow[] }>(
    slug ? `/api/admin/projects/${slug}/releases` : null,
  );
  const [editing, setEditing] = useState<RelRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<{ version: string; title: string; channel: string; published_at: string; notes: string; hidden: boolean; assets: Asset[]; author: string; author_email: string; meta: Meta[] }>({
    version: '', title: '', channel: 'stable', published_at: new Date().toISOString().slice(0, 10), notes: '', hidden: false, assets: [], author: '', author_email: '', meta: [],
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState<RelRow | null>(null);

  const project = useMemo(() => (pj?.projects ?? []).find((p) => p.id === slug), [pj, slug]);

  useEffect(() => {
    if (!slug && (pj?.projects.length ?? 0) > 0) setSlug(pj!.projects[0].id);
  }, [pj, slug]);

  const blankForm = () => ({
    version: '', title: '', channel: 'stable', published_at: new Date().toISOString().slice(0, 10),
    notes: '', hidden: false, assets: [] as Asset[], author: '', author_email: '', meta: [] as Meta[],
  });
  const openCreate = () => {
    setForm(blankForm());
    setErr('');
    setCreating(true);
  };
  const openEdit = async (r: RelRow) => {
    const d = await api.get<{ assets: Asset[] }>(`/api/admin/releases/${r.id}/assets`);
    let meta: Meta[] = [];
    try { meta = JSON.parse(r.meta || '[]'); if (!Array.isArray(meta)) meta = []; } catch { meta = []; }
    setForm({
      version: r.version, title: r.title, channel: r.channel, published_at: r.published_at.slice(0, 10),
      notes: r.notes, hidden: Boolean(r.hidden), assets: d.assets ?? [],
      author: r.author || '', author_email: r.author_email || '', meta,
    });
    setErr('');
    setEditing(r);
  };
  const close = () => { setCreating(false); setEditing(null); };

  const save = async () => {
    if (project?.require_assets && form.assets.filter((a) => a.url.trim()).length === 0) {
      setErr('该项目要求发行版本至少提供一个资产/资源链接');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      if (creating) await api.post(`/api/admin/projects/${slug}/releases`, form);
      else await api.put(`/api/admin/releases/${editing?.id}`, form);
      close();
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const setAsset = (i: number, patch: Partial<Asset>) =>
    setForm({ ...form, assets: form.assets.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const addAsset = () => setForm({ ...form, assets: [...form.assets, { label: '', url: '', note: '' }] });
  const setMeta = (i: number, patch: Partial<Meta>) =>
    setForm({ ...form, meta: form.meta.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const addMeta = () => setForm({ ...form, meta: [...form.meta, { label: '', value: '' }] });

  const dialog = (
    <Dialog open={creating || !!editing} onOpenChange={(_e, d) => { if (!d.open) close(); }}>
      <DialogSurface style={{ maxWidth: 760, width: '94vw' }}>
        <DialogBody>
          <DialogTitle>{creating ? `发行新版本 · ${project?.name ?? ''}` : `编辑版本 v${editing?.version ?? ''}`}</DialogTitle>
          <DialogContent>
            <div className="form-grid">
              <div className="form-row">
                <Field label="版本号 *" style={{ flex: 1 }}><Input value={form.version} onChange={(_e, d) => setForm({ ...form, version: d.value })} placeholder="如 1.4.0" /></Field>
                <Field label="频道" style={{ width: 140 }}>
                  <select className="fluentsel" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                    {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="发布日期" style={{ width: 170 }}><Input type="date" value={form.published_at} onChange={(_e, d) => setForm({ ...form, published_at: d.value })} /></Field>
              </div>
              <Field label="版本标题（可选）"><Input value={form.title} onChange={(_e, d) => setForm({ ...form, title: d.value })} placeholder="本次更新的一句话主题" /></Field>
              <div className="form-row">
                <Field label="发行者（留空=管理员）"><Input value={form.author} onChange={(_e, d) => setForm({ ...form, author: d.value })} placeholder="如 Cat / 团队名" /></Field>
                <Field label="发行者邮箱（Gravatar 头像）"><Input value={form.author_email} onChange={(_e, d) => setForm({ ...form, author_email: d.value })} placeholder="dev@example.com" /></Field>
              </div>
              <Field label="自定义项（补充信息，如校验和、平台、依赖）">
                {form.meta.map((m, i) => (
                  <div className="meta-row" key={i} style={{ marginTop: 6 }}>
                    <Input placeholder="名称" value={m.label} onChange={(_e, d) => setMeta(i, { label: d.value })} />
                    <Input placeholder="内容" value={m.value} onChange={(_e, d) => setMeta(i, { value: d.value })} />
                    <Button appearance="subtle" icon={<DeleteRegular />} onClick={() => setForm({ ...form, meta: form.meta.filter((_x, j) => j !== i) })} />
                  </div>
                ))}
                <Button size="small" appearance="outline" icon={<AddRegular />} onClick={addMeta} style={{ marginTop: 8 }}>添加自定义项</Button>
              </Field>
              <Field label={project?.require_assets ? '资产/资源链接 *（该项目要求必填）' : '资产/资源链接（可选）'}>
                {form.assets.map((a, i) => (
                  <div className="asset-row" key={i} style={{ marginTop: 6 }}>
                    <Input placeholder="名称，如 Windows x64" value={a.label} onChange={(_e, d) => setAsset(i, { label: d.value })} />
                    <Input placeholder="https:// 下载/GitHub Release 资源链接" value={a.url} onChange={(_e, d) => setAsset(i, { url: d.value })} />
                    <Input placeholder="备注/大小" value={a.note} onChange={(_e, d) => setAsset(i, { note: d.value })} />
                    <Button appearance="subtle" icon={<DeleteRegular />} onClick={() => setForm({ ...form, assets: form.assets.filter((_x, j) => j !== i) })} />
                  </div>
                ))}
                <Button size="small" appearance="outline" icon={<AddRegular />} onClick={addAsset} style={{ marginTop: 8 }}>添加资源链接</Button>
              </Field>
              <Field label="发行说明（支持 Markdown/HTML）">
                <Textarea rows={9} value={form.notes} onChange={(_e, d) => setForm({ ...form, notes: d.value })} placeholder={'## 新增\n- …\n## 修复\n- …'} />
              </Field>
              <Switch checked={form.hidden} label="暂不公开（草稿/隐藏）" onChange={(_e, d) => setForm({ ...form, hidden: d.checked })} />
              {err && <div style={{ color: '#a4262c', fontSize: 13 }}>{err}</div>}
            </div>
          </DialogContent>
          <DialogActions>
            <Button appearance="primary" disabled={busy} onClick={save}>{creating ? '发布版本' : '保存修改'}</Button>
            <Button appearance="subtle" onClick={close}>取消</Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );

  return (
    <>
      <div className="sec-title" style={{ justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          项目：
          <select className="fluentsel" style={{ width: 220 }} value={slug} onChange={(e) => setSlug(e.target.value)}>
            {(pj?.projects ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} /{p.id}</option>)}
          </select>
        </span>
        <Button appearance="primary" icon={<AddRegular />} disabled={!slug} onClick={openCreate}>发行新版本</Button>
      </div>
      {loading && <div className="empty"><Spinner size="small" /></div>}
      {!loading && (
        <div className="tblwrap">
          <table className="tbl">
            <thead><tr><th>版本</th><th>频道</th><th>发布日期</th><th>资产</th><th>状态</th><th></th></tr></thead>
            <tbody>
              {(rp?.releases ?? []).map((r) => (
                <tr key={r.id}>
                  <td><b>v{r.version}</b> <span className="muted">{r.title}</span></td>
                  <td><ChannelTag channel={r.channel} /></td>
                  <td>{fmtDate(r.published_at)}</td>
                  <td>{r.asset_count} 条</td>
                  <td>{r.hidden ? <Badge appearance="outline" color="severe">隐藏</Badge> : <Badge appearance="outline" color="informative">已发布</Badge>}</td>
                  <td>
                    <div className="ops">
                      <Button size="small" appearance="subtle" icon={<EditRegular />} onClick={() => openEdit(r)}>编辑</Button>
                      <Button size="small" appearance="subtle" icon={<DeleteRegular />} className="btn-danger" onClick={() => setConfirmDel(r)}>删除</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {(rp?.releases.length ?? 0) === 0 && <tr><td colSpan={6} className="empty">该项目还没有发行版本。</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {dialog}
      <Dialog open={!!confirmDel} onOpenChange={(_e, d) => { if (!d.open) setConfirmDel(null); }}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>删除版本</DialogTitle>
            <DialogContent>确定删除 v{confirmDel?.version} 及其资产与评论关联？不可恢复。</DialogContent>
            <DialogActions>
              <Button className="danger" appearance="primary" onClick={async () => { if (confirmDel) { await api.del(`/api/admin/releases/${confirmDel.id}`); setConfirmDel(null); reload(); } }}>确认删除</Button>
              <Button appearance="subtle" onClick={() => setConfirmDel(null)}>取消</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  );
}
