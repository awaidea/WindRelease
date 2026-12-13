// 后台 · 站点配置（存于 D1 settings 表）
import { useEffect, useState } from 'react';
import { Button, Field, Input, Spinner, Textarea } from '@fluentui/react-components';
import { api, useApi } from '../../api';

const KEYS = ['site_title', 'site_tagline', 'announcement', 'footer'] as const;
type Keys = (typeof KEYS)[number];
const LABELS: Record<Keys, string> = {
  site_title: '站点名称',
  site_tagline: '首页标语',
  announcement: '首页公告（留空则不显示）',
  footer: '页脚文案',
};

export function PanelSettings() {
  const { data, loading } = useApi<{ settings: Partial<Record<Keys, string>> }>('/api/admin/settings');
  const [form, setForm] = useState<Record<Keys, string>>({ site_title: '', site_tagline: '', announcement: '', footer: '' });
  const [saved, setSaved] = useState('');
  useEffect(() => {
    if (data?.settings) setForm({ ...form, ...data.settings });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);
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
  if (loading) return <div className="empty"><Spinner size="small" /></div>;
  return (
    <>
      <div className="sec-title">站点配置</div>
      <div className="detail-card" style={{ maxWidth: 640 }}>
        <div className="form-grid">
          <Field label={LABELS.site_title}><Input value={form.site_title} onChange={(_e, d) => setForm({ ...form, site_title: d.value })} /></Field>
          <Field label={LABELS.site_tagline}><Textarea rows={2} value={form.site_tagline} onChange={(_e, d) => setForm({ ...form, site_tagline: d.value })} /></Field>
          <Field label={LABELS.announcement}><Input value={form.announcement} onChange={(_e, d) => setForm({ ...form, announcement: d.value })} /></Field>
          <Field label={LABELS.footer}><Input value={form.footer} onChange={(_e, d) => setForm({ ...form, footer: d.value })} /></Field>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Button appearance="primary" onClick={save}>保存配置</Button>
            {saved && <span className="muted">{saved}</span>}
          </div>
        </div>
      </div>
    </>
  );
}
