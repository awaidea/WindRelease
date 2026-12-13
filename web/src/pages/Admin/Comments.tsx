// 后台 · 评论审核（隐藏/恢复/删除）
import { useState } from 'react';
import {
  Avatar, Button, Spinner, TabList, Tab,
} from '@fluentui/react-components';
import { EyeOffRegular, EyeRegular, DeleteRegular } from '@fluentui/react-icons';
import { api, useApi } from '../../api';
import { fmtDate } from '../../common';

type Row = {
  id: string; project_id: string; project_name: string; release_id: string | null;
  release_version: string | null; gh_login: string; gh_avatar: string; content: string;
  hidden: number; created_at: string;
};

export function PanelComments() {
  const [onlyHidden, setOnlyHidden] = useState(false);
  const { data, loading, reload } = useApi<{ comments: Row[] }>(
    `/api/admin/comments${onlyHidden ? '?hidden=1' : ''}`,
  );
  const act = async (fn: Promise<unknown>) => { await fn; reload(); };
  return (
    <>
      <div className="sec-title">访客评论 · 反馈审核</div>
      <TabList selectedValue={onlyHidden ? 'hidden' : 'all'} onTabSelect={(_e, d) => setOnlyHidden(d.value === 'hidden')} style={{ marginBottom: 12 }}>
        <Tab value="all">全部</Tab>
        <Tab value="hidden">已隐藏</Tab>
      </TabList>
      {loading ? (
        <div className="empty"><Spinner size="small" /></div>
      ) : (
        <div className="tblwrap">
          <table className="tbl">
            <thead><tr><th>访客</th><th>内容</th><th>对象</th><th>时间</th><th>状态</th><th></th></tr></thead>
            <tbody>
              {(data?.comments ?? []).map((cm) => (
                <tr key={cm.id}>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Avatar size={24} image={{ src: cm.gh_avatar }} name={cm.gh_login} />
                      <a href={`https://github.com/${cm.gh_login}`} target="_blank" rel="noreferrer" className="muted">{cm.gh_login}</a>
                    </span>
                  </td>
                  <td style={{ maxWidth: 380, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{cm.content}</td>
                  <td className="muted">{cm.project_name}{cm.release_version ? ` · v${cm.release_version}` : ' · 项目反馈'}</td>
                  <td className="muted">{fmtDate(cm.created_at)}</td>
                  <td>{cm.hidden ? '已隐藏' : '公开'}</td>
                  <td>
                    <div className="ops">
                      <Button
                        size="small" appearance="subtle"
                        icon={cm.hidden ? <EyeRegular /> : <EyeOffRegular />}
                        onClick={() => act(api.patch(`/api/admin/comments/${cm.id}`, { hidden: !cm.hidden }))}
                        title={cm.hidden ? '恢复显示' : '隐藏'}
                      />
                      <Button size="small" appearance="subtle" className="btn-danger" icon={<DeleteRegular />} onClick={() => act(api.del(`/api/admin/comments/${cm.id}`))} title="删除" />
                    </div>
                  </td>
                </tr>
              ))}
              {(data?.comments.length ?? 0) === 0 && <tr><td colSpan={6} className="empty">暂无评论。</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
