// 安装向导：建库注入 + 管理员 + 基础站点/OAuth 配置（一次表单完成）
import { useState } from 'react';
import { Button, Divider, Field, Input, Spinner } from '@fluentui/react-components';
import { api } from '../api';
import { SiteBrand } from '../common';
import type { SiteCfg } from '../App';

export function InstallPage({ done, cfg }: { done: () => void; cfg?: SiteCfg | null }) {
  const [f, setF] = useState({
    site_title: 'WindRelease',
    site_desc: '',
    email: '',
    password: '',
    password2: '',
    oauth_client_id: '',
    oauth_client_secret: '',
    oauth_advanced: false,
    oauth_name: 'GitHub',
    oauth_authorize_url: '',
    oauth_token_url: '',
    oauth_userinfo_url: '',
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const sub = async () => {
    setErr('');
    if (!f.email || f.password.length < 8 || f.password !== f.password2) {
      setErr('请填写管理员邮箱，两次输入的密码一致且至少 8 位');
      return;
    }
    setBusy(true);
    try {
      await api.post('/api/setup/install', {
        site_title: f.site_title,
        site_desc: f.site_desc,
        email: f.email,
        password: f.password,
        oauth_name: f.oauth_name,
        oauth_client_id: f.oauth_client_id,
        oauth_client_secret: f.oauth_client_secret,
        ...(f.oauth_advanced
          ? { oauth_authorize_url: f.oauth_authorize_url, oauth_token_url: f.oauth_token_url, oauth_userinfo_url: f.oauth_userinfo_url }
          : {}),
      });
      done();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-card wide">
      <div className="login-head">
        <SiteBrand site={{ site_title: 'WindRelease', ...(cfg?.site || {}) }} />
        <h2>安装向导</h2>
      </div>
      <Field label="站点名称"><Input value={f.site_title} onChange={(_e, d) => setF({ ...f, site_title: d.value })} /></Field>
      <Field label="站点描述（用于 SEO 描述）"><Input value={f.site_desc} onChange={(_e, d) => setF({ ...f, site_desc: d.value })} /></Field>
      <Divider />
      <Field label="管理员邮箱" required><Input type="email" value={f.email} onChange={(_e, d) => setF({ ...f, email: d.value })} /></Field>
      <div className="form-row">
        <Field label="管理员密码"><Input type="password" value={f.password} onChange={(_e, d) => setF({ ...f, password: d.value })} /></Field>
        <Field label="确认密码"><Input type="password" value={f.password2} onChange={(_e, d) => setF({ ...f, password2: d.value })} /></Field>
      </div>
      <Divider />
      <div className="sec-title" style={{ margin: 0 }}>OAuth 访客登录（可跳过，后台设置内随时修改）</div>
      <div className="form-row">
        <Field label="Client ID"><Input value={f.oauth_client_id} onChange={(_e, d) => setF({ ...f, oauth_client_id: d.value })} placeholder="Iv1.xx…" /></Field>
        <Field label="Client Secret"><Input value={f.oauth_client_secret} onChange={(_e, d) => setF({ ...f, oauth_client_secret: d.value })} /></Field>
      </div>
      <label className="toggler">
        <input type="checkbox" checked={f.oauth_advanced} onChange={(e) => setF({ ...f, oauth_advanced: e.target.checked })} />
        自定义 OAuth2 提供商（非 GitHub）
      </label>
      {f.oauth_advanced && (
        <>
          <Field label="提供商名称"><Input value={f.oauth_name} onChange={(_e, d) => setF({ ...f, oauth_name: d.value })} /></Field>
          <Field label="Authorize URL"><Input value={f.oauth_authorize_url} onChange={(_e, d) => setF({ ...f, oauth_authorize_url: d.value })} placeholder="https://git.example.com/login/oauth/authorize" /></Field>
          <Field label="Token URL"><Input value={f.oauth_token_url} onChange={(_e, d) => setF({ ...f, oauth_token_url: d.value })} /></Field>
          <Field label="Userinfo URL"><Input value={f.oauth_userinfo_url} onChange={(_e, d) => setF({ ...f, oauth_userinfo_url: d.value })} /></Field>
        </>
      )}
      {err && <div style={{ color: '#a4262c', fontSize: 13 }}>{err}</div>}
      <Button appearance="primary" className="login-oauth" disabled={busy} onClick={sub} icon={busy ? <Spinner size="tiny" /> : undefined}>
        写入数据库并完成安装
      </Button>
      <p className="muted center">安装会创建数据表、管理员账号与会话密钥；完成后安装向导自动封闭。</p>
    </div>
  );
}
