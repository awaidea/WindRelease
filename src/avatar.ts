// 头像服务：Gravatar（发行者头像，邮箱 MD5）+ 外部头像镜像前缀
import { md5Hex } from './md5';
import type { SettingsMap } from './store';

/** Gravatar：支持自定义镜像源（gravatar_base） */
export function gravatarUrl(email: string, s: SettingsMap): string {
  const base = (s.gravatar_base || 'https://www.gravatar.com/avatar/').trim();
  const d = s.gravatar_default || 'retro';
  return `${base.endsWith('/') ? base : base + '/'}${md5Hex(email.trim().toLowerCase())}?s=96&d=${encodeURIComponent(d)}`;
}

/** 外部图片头像镜像前缀：设置后以 prefix + 原址加裁 */
export function mirrorAvatar(url: string, s: SettingsMap): string {
  const prefix = (s.avatar_mirror_prefix || '').trim();
  if (!url || !prefix || !url.startsWith('http')) return url;
  if (url.startsWith(prefix)) return url; // 已代理过
  return prefix + url;
}
