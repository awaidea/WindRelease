// 后台 · 站点配置：基础（全站 Logo）/ HTML 文案 / 主题系统(导入导出) / OAuth 多提供商 / 头像源 / 改密
import { useEffect, useState } from 'react';
import {
  Button, Dialog, DialogActions, DialogBody, DialogContent, DialogSurface, DialogTitle,
  Divider, Field, Input, Spinner, Textarea,
} from '@fluentui/react-components';
import { AddRegular, DeleteRegular, EditRegular } from '@fluentui/react-icons';
import { api, useApi } from '../../api';
import { DEFAULT_THEME, type ThemeCfg } from '../../theme';

type SMap = Record<string, string>;
type Prov = {
  id: string; name: string; client_id: string; client_secret: string;
  authorize_url: string; token_url: string; userinfo_url: string; scope: string;
  profile_url: string; id_field: string; login_field: string; name_field: string; avatar_field: string;
};
const BLANK_PROV: Prov = {
  id: '', name: '', client_id: '', client_secret: '',
  authorize_url: '', token_url: '', userinfo_url: '', scope: 'read:user',
  profile_url: '', id_field: 'id', login_field: 'login', name_field: 'name', avatar_field: 'avatar_url',
};

export function PanelSettings() {
  const { data, loading, reload } = useApi<{ settings: SMap }>('/api/admin/settings');
  const [form, setForm] = useState<SMap>({});
  const [th, setTh] = useState<ThemeCfg>(DEFAULT_THEME);
  const [provs, setProvs] = useState<Prov[]>([]);
  const [editing, setEditing] = useState<Prov | null>(null);
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwm, setPwm] = useState('');

  useEffect(() => {
    if (!data?.settings) return;
    setForm(data.settings);
    try { setTh({ ...DEFAULT_THEME, ...JSON.parse(data.settings.theme_json || '{}') }); } catch { setTh(DEFAULT_THEME); }
    try {
      const p = JSON.parse(data.settings.oauth_providers || '[]');
      setProvs(Array.isArray(p) ? p.map((x: Partial<Prov>) => ({ ...BLANK_PROV, ...x })) : []);
    } catch { setProvs([]); }
  }, [data]);

  const save = async () => {
    setSaved('保存中…');
    try {
      await api.put('/api/admin/settings', {
        ...form,
        theme_json: JSON.stringify(th),
        oauth_providers: JSON.stringify(provs.filter((p) => p.id && p.name)),
      });
      setSaved('已保存 ✓');
      reload();
    } catch (e) {
      setSaved((e as Error).message);
    }
    setTimeout(() => setSaved(''), 2500);
  };

  const exportTheme = () => {
    const blob = new Blob([JSON.stringify(th, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'windrelease-theme.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importTheme = (file?: File) => {
    if (!file) return;
    file.text().then((txt) => {
      try {
        setTh({ ...DEFAULT_THEME, ...JSON.parse(txt) });
        setSaved('主题已导入，点击保存生效');
      } catch {
        setSaved('导入失败：不是合法的 JSON');
      }
    });
  };

  const changePw = async () => {
    setPwm('');
    try {
      await api.post('/api/auth/admin/password', pw);
      setPwm('密码已更新 ✓');
      setPw({ current: '', next: '' });
    } catch (e) {
      setPwm((e as Error).message);
    }
  };

  if (loading) return <div className="empty"><Spinner size="small" /></div>;
  const inp = (k: string, label: string, ph?: string) => (
    <Field label={label}><Input value={form[k] ?? ''} placeholder={ph} onChange={(_e, d) => setForm({ ...form, [k]: d.value })} /></Field>
  );
  const thInp = (k: keyof ThemeCfg, label: string, ph?: string) => (
    <Field label={label}><Input value={String(th[k] ?? '')} placeholder={ph} onChange={(_e, d) => setTh({ ...th, [k]: d.value })} /></Field>
  );
  const saveProv = (p: Prov) => {
    setProvs((list) => {
      const hit = list.findIndex((x) => x.id === p.id);
      if (hit >= 0) return list.map((x, i) => (i === hit ? p : x));
      return [...list, p].slice(0, 8);
    });
    setEditing(null);
    setCreating(false);
  };

  return (
    <>
      <div className="sec-title">站点配置</div>
      <div className="detail-card">
        <div className="form-grid">
          {inp('site_title', '站点名称')}
          {inp('site_desc', '站点描述（SEO）')}
          {inp('site_icon', '方形站点图标 URL（favicon/品牌位，支持 data:URI）')}
          {inp('site_logo', '横版 Logo（全站：顶栏+登录页+安装页，留空=方形图标）', 'https://…/logo.svg')}
          <Field label="首页标语"><Textarea rows={2} value={form.site_tagline ?? ''} onChange={(_e, d) => setForm({ ...form, site_tagline: d.value })} /></Field>
          <Field label="首页公告（支持 HTML）"><Textarea rows={2} value={form.announcement ?? ''} onChange={(_e, d) => setForm({ ...form, announcement: d.value })} /></Field>
          <Field label="页脚（支持 HTML）"><Textarea rows={2} value={form.footer ?? ''} onChange={(_e, d) => setForm({ ...form, footer: d.value })} /></Field>

          <Divider />
          <div className="sec-title" style={{ margin: '4px 0' }}>主题系统</div>
          <div className="form-row">
            <Field label="主题色（hex）"><Input value={th.accent} placeholder="#0f6cbd" onChange={(_e, d) => setTh({ ...th, accent: d.value })} /></Field>
            <Field label="首页卡片风格">
              <select className="fluentsel" value={th.card_style} onChange={(e) => setTh({ ...th, card_style: e.target.value as ThemeCfg['card_style'] })}>
                <option value="soft">柔和</option><option value="outline">描边</option><option value="shadow">投影</option><option value="flat">扁平</option>
              </select>
            </Field>
            <Field label="默认明暗模式">
              <select className="fluentsel" value={th.mode} onChange={(e) => setTh({ ...th, mode: e.target.value as ThemeCfg['mode'] })}>
                <option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option>
              </select>
            </Field>
          </div>
          <div className="form-row">
            {thInp('page_bg', '全站背景（颜色或图片 URL）', '#f6f8fb / https://…')}
            {thInp('card_bg', '卡片背景', '留空=默认')}
            {thInp('hero_bg', '首页横幅背景（颜色/图片）', '留空=主题渐变')}
          </div>
          <div className="form-row">
            {thInp('font', '全站字体（font-family）', '如：Noto Sans SC, sans-serif')}
            {thInp('font_url', '字体 CSS 地址（@import）', 'https://fonts…css2?family=…')}
          </div>
          <div className="form-row">
            <Field label="自定义 CSS"><Textarea rows={5} value={th.custom_css} onChange={(_e, d) => setTh({ ...th, custom_css: d.value })} placeholder="追加到全站的全局样式" /></Field>
            <Field label="自定义 JS"><Textarea rows={5} value={th.custom_js} onChange={(_e, d) => setTh({ ...th, custom_js: d.value })} placeholder="站点加载后执行（统计脚本、小工具等）" /></Field>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button appearance="outline" onClick={exportTheme}>导出主题 JSON</Button>
            <label className="fluentsel" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', padding: '5px 12px', width: 'auto' }}>
              导入主题 JSON
              <input type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={(e) => importTheme(e.target.files?.[0])} />
            </label>
            <Button appearance="subtle" onClick={() => setTh(DEFAULT_THEME)}>恢复默认主题</Button>
          </div>

          <Divider />
          <div className="sec-title" style={{ margin: '4px 0', justifyContent: 'space-between' }}>
            OAuth 提供商（访客登录）
            <Button size="small" appearance="primary" icon={<AddRegular />} onClick={() => { setEditing({ ...BLANK_PROV }); setCreating(true); }}>添加</Button>
          </div>
          {provs.length === 0 && <div className="muted">未配置。添加后访客可在登录页使用第三方账户（多平台）登录评论。</div>}
          {provs.map((p) => (
            <div className="prov-row" key={p.id}>
              <b>{p.name}</b>
              <span className="muted">{p.id} · {p.client_id.slice(0, 10)}… · secret:{p.client_secret ? '已配置' : '未填'}</span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
                <Button size="small" appearance="subtle" icon={<EditRegular />} onClick={() => { setEditing({ ...p }); setCreating(false); }} />
                <Button size="small" appearance="subtle" className="btn-danger" icon={<DeleteRegular />} onClick={() => setProvs(provs.filter((x) => x.id !== p.id))} />
              </span>
            </div>
          ))}

          <Divider />
          <div className="sec-title" style={{ margin: '4px 0' }}>头像源</div>
          {inp('gravatar_base', 'Gravatar 源（镜像）', 'https://www.gravatar.com/avatar/')}
          {inp('gravatar_default', '默认头像样式（retro / identicon / mp / wavatar）')}
          {inp('avatar_mirror_prefix', '外部头像代理前缀', '如 https://ghproxy.net/')}

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Button appearance="primary" onClick={save}>保存全部配置</Button>
            {saved && <span className="muted">{saved}</span>}
          </div>

          <Divider />
          <div className="sec-title" style={{ margin: '4px 0' }}>修改管理员密码</div>
          <div className="form-row">
            <Field label="当前密码"><Input type="password" value={pw.current} onChange={(_e, d) => setPw({ ...pw, current: d.value })} /></Field>
            <Field label="新密码（≥8 位）"><Input type="password" value={pw.next} onChange={(_e, d) => setPw({ ...pw, next: d.value })} /></Field>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Button onClick={changePw} disabled={!pw.current || pw.next.length < 8}>更新密码</Button>
            {pwm && <span className="muted">{pwm}</span>}
          </div>
        </div>
      </div>

      <Dialog open={!!editing} onOpenChange={(_e, d) => { if (!d.open) { setEditing(null); setCreating(false); } }}>
        <DialogSurface style={{ maxWidth: 560, width: '94vw' }}>
          <DialogBody>
            <DialogTitle>{creating ? '添加 OAuth 提供商' : `编辑 ${editing?.name || editing?.id}`}</DialogTitle>
            <DialogContent>
              {editing && (
                <div className="form-grid">
                  <div className="form-row">
                    <Field label="ID（URL 片段）"><Input value={editing.id} disabled={!creating} onChange={(_e, d) => setEditing({ ...editing, id: d.value })} placeholder="github" /></Field>
                    <Field label="显示名称"><Input value={editing.name} onChange={(_e, d) => setEditing({ ...editing, name: d.value })} placeholder="GitHub" /></Field>
                  </div>
                  <Field label="Client ID"><Input value={editing.client_id} onChange={(_e, d) => setEditing({ ...editing, client_id: d.value })} /></Field>
                  <Field label="Client Secret（•••••••• 表示不修改）"><Input value={editing.client_secret} onChange={(_e, d) => setEditing({ ...editing, client_secret: d.value })} /></Field>
                  <Divider />
                  <p className="muted" style={{ margin: 0 }}>留空使用 GitHub 默认端点；自建服务请填全以下地址。</p>
                  <Field label="Authorize URL"><Input value={editing.authorize_url} placeholder="https://github.com/login/oauth/authorize" onChange={(_e, d) => setEditing({ ...editing, authorize_url: d.value })} /></Field>
                  <Field label="Token URL"><Input value={editing.token_url} placeholder="https://github.com/login/oauth/access_token" onChange={(_e, d) => setEditing({ ...editing, token_url: d.value })} /></Field>
                  <Field label="Userinfo URL"><Input value={editing.userinfo_url} placeholder="https://api.github.com/user" onChange={(_e, d) => setEditing({ ...editing, userinfo_url: d.value })} /></Field>
                  <Field label="个人主页模板（{login} 占位）"><Input value={editing.profile_url} placeholder="https://github.com/{login}" onChange={(_e, d) => setEditing({ ...editing, profile_url: d.value })} /></Field>
                  <div className="form-row">
                    <Field label="Scope"><Input value={editing.scope} onChange={(_e, d) => setEditing({ ...editing, scope: d.value })} /></Field>
                    <Field label="ID 字段"><Input value={editing.id_field} onChange={(_e, d) => setEditing({ ...editing, id_field: d.value })} /></Field>
                    <Field label="用户名字段"><Input value={editing.login_field} onChange={(_e, d) => setEditing({ ...editing, login_field: d.value })} /></Field>
                  </div>
                  <div className="form-row">
                    <Field label="昵称字段"><Input value={editing.name_field} onChange={(_e, d) => setEditing({ ...editing, name_field: d.value })} /></Field>
                    <Field label="头像字段"><Input value={editing.avatar_field} onChange={(_e, d) => setEditing({ ...editing, avatar_field: d.value })} /></Field>
                  </div>
                </div>
              )}
            </DialogContent>
            <DialogActions>
              <Button appearance="primary" onClick={() => editing && saveProv(editing)} disabled={!editing?.id || !editing?.name || !editing?.client_id || !editing?.client_secret}>
                确定
              </Button>
              <Button appearance="subtle" onClick={() => { setEditing(null); setCreating(false); }}>取消</Button>
            </DialogActions>
          </DialogBody>
        </DialogSurface>
      </Dialog>
    </>
  );
}
