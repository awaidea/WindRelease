// 后台 · 项目管理面板
import { useState } from 'react';
import {
  Badge, Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle,
  Field, Input, Spinner, Switch, Textarea,
} from '@fluentui/react-components';
import { DeleteRegular, EditRegular, AddRegular } from '@fluentui/react-icons';
import { api, useApi } from '../../api';

export type AdminProject = {
  id: string; name: string; tagline: string; description: string; repo: string; homepage: string;
  docs: string; color: string; links_label: string; require_assets: number; hidden: number; sort: number;
  release_count?: number; latest_version?: string | null; created_at: string; updated_at: string;
};

const BLANK = {
  id: '', name: '', tagline: '', description: '', repo: '', homepage: '', docs: '',
  color: '#0f6cbd', links_label: '项目链接', require_assets: false, sort: 0,
};

export function PanelProjects() {
  const { data, loading, reload, error } = useApi<{ projects: AdminProject[] }>('/api/admin/projects');
  const [editing, setEditing] = useState<AdminProject | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ ...BLANK });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirmDel, setConfirmDel] = useState<AdminProject | null>(null);

  const openCreate = () => {
    setForm({ ...BLANK });
    setErr('');
    setCreating(true);
  };
  const openEdit = (p: AdminProject) => {
    setForm({ ...p, require_assets: Boolean(p.require_assets) });
    setErr('');
    setEditing(p);
  };
  const close = () => {
    setCreating(false);
    setEditing(null);
  };
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      if (creating) await api.post('/api/admin/projects', form);
      else await api.put(`/api/admin/projects/${editing?.id}`, form);
      close();
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const del = async (p: AdminProject) => {
    await api.del(`/api/admin/projects/${p.id}`);
    setConfirmDel(null);
    reload();
  };

  const F = (k: keyof typeof BLANK, label: string, hint?: string, big = false) => (
    <Field label={label} validationMessage={hint} style={{ width: '100%' }}>
      {big ? (
        <Textarea rows={4} value={String((form as never as Record<string, string>)[k] ?? '')} onChange={(_e, d) => setForm({ ...form, [k]: d.value })} />
      ) : (
        <Input
          type={k === 'sort' ? 'number' : 'text'}
          value={String((form as never as Record<string, string | number>)[k] ?? '')}
          onChange={(_e, d) => setForm({ ...form, [k]: d.value })}
        />
      )}
    </Field>
  );

  return (
    <>
      <div className="sec-title" style={{ justifyContent: 'space-between' }}>
        项目发行目录
        <Button appearance="primary" icon={<AddRegular />} onClick={openCreate}>新建项目</Button>
      </div>
      {error && <div style={{ color: '#a4262c' }}>{error}</div>}
      {loading ? (
        <div className="empty"><Spinner size="small" /></div>
      ) : (
        <div className="tblwrap">
          <table className="tbl">
            <thead>
              <tr><th>项目</th><th>最新版本</th><th>版本数</th><th>资产要求</th><th>状态</th><th></th></tr>
            </thead>
            <tbody>
              {(data?.projects ?? []).map((p) => (
                <tr key={p.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 3, background: p.color }} />
                      <div>
                        <b>{p.name}</b> <span className="muted">/{p.id}</span>
                        <div className="muted">{p.tagline}</div>
                      </div>
                    </div>
                  </td>
                  <td>{p.latest_version ? `v${p.latest_version}` : '—'}</td>
                  <td>{p.release_count ?? 0}</td>
                  <td>{p.require_assets ? <Badge appearance="outline" color="brand">必需</Badge> : <Badge appearance="ghost">可选</Badge>}</td>
                  <td>{p.hidden ? <Badge appearance="outline" color="severe">隐藏</Badge> : <Badge appearance="outline" color="informative">展示中</Badge>}</td>
                  <td>
                    <div className="ops">
                      <Button size="small" appearance="subtle" icon={<EditRegular />} onClick={() => openEdit(p)}>编辑</Button>
                      <Button size="small" appearance="subtle" icon={<DeleteRegular />} onClick={() => setConfirmDel(p)}>删除</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {(data?.projects.length ?? 0) === 0 && (
                <tr><td colSpan={6} className="empty">还没有项目，点击右上角新建。</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={creating || !!editing} onOpenChange={(_e, d) => { if (!d.open) close(); }}>
        <DialogSurface style={{ maxWidth: 640 }}>
          <DialogBody>
            <DialogTitle>{creating ? '新建项目' : `编辑项目 · ${editing?.name ?? ''}`}</DialogTitle>
            <DialogContent>
              <div className="form-grid">
                <div className="form-row">
                  {F('id', '项目标识 (slug，发布后不建议改动)')}
                  {F('color', '主题色')}
                </div>
                {F('name', '项目名称')}
                {F('tagline', '一句话简介')}
                {F('description', '项目说明（支持 Markdown）', undefined, true)}
                <div className="form-row">
                  {F('homepage', '项目主页 / 下载站链接')}
                  {F('repo', 'GitHub / 代码仓库链接')}
                  {F('docs', '文档链接')}
                </div>
                <div className="form-row">
                  {F('links_label', '主按钮文案')}
                  {F('sort', '排序权重（越大越靠前）')}
                </div>
                <Switch
                  checked={Boolean(form.require_assets)}
                  label="发行新版本时必须提供资产/资源链接"
                  onChange={(_e, d) => setForm({ ...form, require_assets: d.checked })}
                />
                {editing && (
                  <Switch
                    checked={Boolean(editing.hidden)}
                    label="隐藏该项目（前台不展示）"
                    onChange={(_e, d) => api.put(`/api/admin/projects/${editing.id}`, { hidden: d.checked }).then(reload)}
                  />
                )}
                {err && <div style={{ color: '#a4262c', fontSize: 13 }}>{err}</div>}
              </div>
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" disabled={busy} onClick={save}>{creating ? '创建' : '保存'}</Button>
              <Button appearance="subtle" onClick={close}>取消</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>

      <Dialog open={!!confirmDel} onOpenChange={(_e, d) => { if (!d.open) setConfirmDel(null); }}>
        <DialogSurface>
          <DialogBody>
            <DialogTitle>删除项目</DialogTitle>
            <DialogContent>
              将连同其全部版本、资产与评论一起删除「{confirmDel?.name}」，此操作不可恢复。确定？
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" className="danger" onClick={() => confirmDel && del(confirmDel)}>确认删除</Button>
              <Button appearance="subtle" onClick={() => setConfirmDel(null)}>取消</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  );
}
