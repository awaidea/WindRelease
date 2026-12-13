// 访客评论区（GitHub 身份）：列表 + 发布 + 本人/管理员删除
import { useState } from 'react';
import { Avatar, Button, Spinner, Textarea } from '@fluentui/react-components';
import { DeleteRegular } from '@fluentui/react-icons';
import { api, useApi, type Session } from './api';
import { fmtDate, ghLoginUrl } from './common';

type Comment = {
  id: string;
  gh_login: string;
  gh_name: string;
  gh_avatar: string;
  content: string;
  created_at: string;
};

export function Comments({
  project,
  release,
  session,
  title = '访客反馈',
}: {
  project: string;
  release?: string;
  session: Session | null;
  title?: string;
}) {
  const sSty = { foot: { display: 'flex', gap: 10, alignItems: 'center' as const, marginTop: 8 }, list: { marginTop: 6 } };
  const params = new URLSearchParams({ project });
  if (release) params.set('release', release);
  const { data, loading, reload } = useApi<{ comments: Comment[] }>(`/api/public/comments?${params}`);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setErr('');
    try {
      await api.post('/api/public/comments', { project, release: release || '', content: text.trim() });
      setText('');
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api.del(`/api/public/comments/${id}`);
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const comments = data?.comments ?? [];
  return (
    <section className="comments">
      <div className="sec-title">{title} <span className="muted">({comments.length})</span></div>
      {session?.user ? (
        <>
          <Textarea
            value={text}
            onChange={(_e, d) => setText(d.value)}
            placeholder="分享你的使用反馈、意见建议…"
            resize="vertical"
            rows={3}
            maxLength={2000}
          />
          <div style={sSty.foot}>
            <Button appearance="primary" onClick={submit} disabled={busy || !text.trim()} icon={busy ? <Spinner size="tiny" /> : undefined}>
              发布反馈
            </Button>
            <span className="muted">以 GitHub 账号 {session.user.login} 的身份发布</span>
          </div>
        </>
      ) : session?.github_enabled ? (
        <div className="cardbox" style={{ padding: 14, background: '#fff' }}>
          <Button appearance="primary" as="a" href={ghLoginUrl()}>使用 GitHub 登录后参与讨论</Button>
        </div>
      ) : (
        <div className="empty">站点暂未配置 GitHub OAuth，访客评论功能不可用。</div>
      )}
      {err && <p style={{ color: '#a4262c' }}>{err}</p>}
      <div style={sSty.list}>
        {loading && <Spinner size="tiny" label="加载评论…" />}
        {!loading && comments.length === 0 && <div className="empty">还没有反馈，来抢沙发。</div>}
        {comments.map((cm) => (
          <div className="cmt" key={cm.id}>
            <Avatar size={32} image={{ src: cm.gh_avatar }} name={cm.gh_login} />
            <div className="cb">
              <div className="ch">
                <a href={`https://github.com/${cm.gh_login}`} target="_blank" rel="noreferrer"><b>{cm.gh_login}</b></a>
                {cm.gh_name && cm.gh_name !== cm.gh_login && <span className="muted">{cm.gh_name}</span>}
                <time>{fmtDate(cm.created_at)}</time>
                {(session?.admin || session?.user?.login === cm.gh_login) && (
                  <Button appearance="subtle" size="small" icon={<DeleteRegular />} onClick={() => remove(cm.id)} title="删除" />
                )}
              </div>
              <div className="ctext">{cm.content}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
