// 后台 · 站点配置：基础信息 / 外观（图标、HTML 公告页脚）/ OAuth2 凭证 / 头像源 / 改密
import { useEffect, useState } from 'react';
import { Button, Divider, Field, Input, Spinner, Switch, Textarea } from '@fluentui/react-components';
import { api, useApi } from '../../api';

type SMap = Record<string, string>;
const BASIC = [
  ['site_title', '站点名称'],
  ['site_desc', '站点描述（SEO / meta description）'],
  ['site_icon', '站点图标（图片 URL，支持 data:URI）'],
] as const;
const HTML = [
  ['site_tagline', '首页标语（纯文本）'],
  ['announcement', '首页公告（支持 HTML）'],
  ['footer', '页脚（支持 HTML）'],
] as const;
const OAUTH = [
  ['oauth_name', '提供商名称', ''],
  ['oauth_client_id', 'Client ID', ''],
  ['oauth_client_secret', 'Client Secret（不修改则保留 ••••••••）', ''],
  ['oauth_authorize_url', 'Authorize URL', 'https://github.com/login/oauth/authorize'],
  ['oauth_token_url', 'Token URL', 'https://github.com/login/oauth/access_token'],
  ['oauth_userinfo_url', 'Userinfo URL', 'https://api.github.com/user'],
  ['oauth_scope', 'Scope', 'read:user'],
  ['oauth_id_field', 'ID 字段名', 'id'],
  ['oauth_login_field', '用户名字段名', 'login'],
  ['oauth_name_field', '显示名字段名', 'name'],
  ['oauth_avatar_field', '头像字段名', 'avatar_url'],
] as const;
const AVATAR = [
  ['gravatar_base', 'Gravatar 源（自定义镜像，如 https://gravatar.example.com/avatar/）'],
  ['gravatar_default', 'Gravatar 默认样式（retro / identicon / mp / wavatar）'],
  ['avatar_mirror_prefix', '外部头像代理前缀（如 https://ghproxy.net/ + 原地址）'],
] as const;

export function PanelSettings() {
  const { data, loading } = useApi<{ settings: SMap }>('/api/admin/settings');
  const [form, setForm] = useState<SMap>({});
  const [adv, setAdv] = useState(false);
  const [saved, setSaved] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [pwm, setPwm] = useState('');
  useEffect(() => { if (data?.settings) setForm(data.settings); }, [data]);

  const save = async () => {
    setSaved('保存中…');
    try {
      await api.put('/api/admin/settings', form);
      setSaved('已保存 ✓');
    } catch (e) {
      setSaved((e as Error).message);
    }
    setTimeout(() => setSaved(''), 2500);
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
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  const inp = (k: string, label: string, ph?: string) => (
    <Field label={label}><Input value={form[k] ?? ''} placeholder={ph} onChange={(_e, d) => set(k, d.value)} /></Field>
  );

  return (
    <>
      <div className="sec-title">站点配置</div>
      <div className="detail-card">
        <div className="form-grid">
          {BASIC.map(([k, l]) => inp(k, l))}
          {HTML.map(([k, l]) => (
            <Field key={k} label={l}><Textarea rows={k === 'site_tagline' ? 2 : 3} value={form[k] ?? ''} onChange={(_e, d) => set(k, d.value)} /></Field>
          ))}
          <Divider />
          <div className="sec-title" style={{ margin: '4px 0' }}>访客 OAuth2 登录</div>
          <Switch
            checked={form.oauth_enabled === '1'}
            label="启用访客登录（评论/反馈需登录）"
            onChange={(_e, d) => set('oauth_enabled', d.checked ? '1' : '')}
          />
          {inp('oauth_name', OAUTH[0][1], 'GitHub')}
          <div className="form-row">{inp('oauth_client_id', OAUTH[1][1], 'Iv1…')}{inp('oauth_client_secret', OAUTH[2][1])}</div>
          <label className="toggler">
            <input type="checkbox" checked={adv} onChange={(e) => setAdv(e.target.checked)} /> 自定义提供商端点 / 字段映射（默认 GitHub）
          </label>
          {adv && (
            <>
              {OAUTH.slice(3, 6).map(([k, l, ph]) => inp(k, l, ph))}
              <div className="form-row">{inp('oauth_scope', OAUTH[6][1], OAUTH[6][2])}</div>
              <div className="form-row">
                {OAUTH.slice(7).map(([k, l, ph]) => <Field key={k} label={l}><Input value={form[k] ?? ''} placeholder={ph ?? ''} onChange={(_e, d) => set(k, d.value)} /></Field>)}
              </div>
            </>
          )}
          <Divider />
          <div className="sec-title" style={{ margin: '4px 0' }}>头像源</div>
          {AVATAR.map(([k, l]) => inp(k, l))}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Button appearance="primary" onClick={save}>保存配置</Button>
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
    </>
  );
}
