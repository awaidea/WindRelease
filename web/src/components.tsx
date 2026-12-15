// 访客评论区（OAuth 身份）：列表 + 发布 + 本人/管理员删除；入口统一走 /login
import { useState } from 'react';
import { Avatar, Button, Spinner, Textarea } from '@fluentui/react-components';
import { DeleteRegular } from '@fluentui/react-icons';
import { api, useApi, type Session } from './api';
import { fmtDate, loginReturnUrl } from './common';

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
      {session?.user && !session?.user.nickname && (
        <div className="nick-tip">
          建议先 <a href={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>设置昵称</a>，评论将以昵称展示。
        </div>
      )}
      {session?.user ? (
        <>
          <Textarea
            value={text}
            onChange={(_e, d) => setText(d.value)}
            placeholder="写下你的反馈…"
            resize="vertical"
            rows={3}
            maxLength={2000}
          />
          <div style={sSty.foot}>
            <Button appearance="primary" onClick={submit} disabled={busy || !text.trim()} icon={busy ? <Spinner size="tiny" /> : undefined}>
              发布反馈
            </Button>
          </div>
        </>
      ) : (
        <div className="cardbox" style={{ padding: 14, background: 'var(--card-bg, #fff)' }}>
          <Button appearance="primary" as="a" href={loginReturnUrl()}>
            {session?.profile?.provider || 'OAuth'} 登录后评论
          </Button>
        </div>
      )}
      {err && <p style={{ color: '#a4262c' }}>{err}</p>}
      <div style={sSty.list}>
        {loading && <Spinner size="tiny" label="加载评论…" />}
        {!loading && comments.length === 0 && <div className="empty">暂无反馈。</div>}
        {comments.map((cm) => (
          <div className="cmt" key={cm.id}>
            <Avatar size={32} image={{ src: cm.gh_avatar }} name={cm.gh_login} />
            <div className="cb">
              <div className="ch">
                {session?.user?.login === cm.gh_login && session?.user?.profile_url ? (
                  <a href={session.user.profile_url} target="_blank" rel="noreferrer"><b>{cm.gh_name || cm.gh_login}</b></a>
                ) : (
                  <b>{cm.gh_name || cm.gh_login}</b>
                )}
                {cm.gh_name && cm.gh_name !== cm.gh_login && <span className="muted">@{cm.gh_login}</span>}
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
