// 访客统一登录页（OAuth2 登录入口，用于评论/反馈）
import { Avatar, Button } from '@fluentui/react-components';
import { DismissRegular } from '@fluentui/react-icons';
import type { Session } from '../api';
import type { SiteCfg } from '../App';

export function LoginPage({ session, cfg }: { session: Session | null; cfg: SiteCfg | null }) {
  const provider = cfg?.oauth?.name || 'GitHub';
  const next = new URLSearchParams(window.location.search).get('next') || '/';
  if (session?.user) {
    const u = session.user;
    return (
      <div className="login-card">
        <div className="login-head">
          <Avatar size={40} image={{ src: u.avatar }} name={u.login} />
          <h2>{u.login}</h2>
        </div>
        <p className="muted">已登录，去项目页参与评论与反馈。</p>
        <div className="login-actions">
          <Button appearance="primary" as="a" href="/">返回首页</Button>
          <Button appearance="subtle" icon={<DismissRegular />} onClick={async () => { await fetch('/gh/logout', { method: 'POST', credentials: 'same-origin' }); location.reload(); }}>
            退出登录
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="login-card">
      <div className="login-head">
        <span className="logo-mark">W</span>
        <h2>访客登录</h2>
      </div>
      {cfg?.oauth?.enabled ? (
        <>
          <Button appearance="primary" size="large" className="login-oauth" as="a" href={`/gh/login?next=${encodeURIComponent(next)}`}>
            使用 {provider} 账户登录
          </Button>
          <p className="muted center">登录身份仅用于评论、反馈的署名展示。</p>
        </>
      ) : (
        <p className="muted center">站点尚未配置 OAuth 登录，可在管理后台「站点配置」中填写 OAuth2 凭证。</p>
      )}
      <div className="login-foot muted"><a href="/admin">管理员入口</a></div>
    </div>
  );
}
