// 主题引擎：把后台主题 JSON 应用到全站（色彩、字体、背景、明暗），并生成 Fluent 品牌主题
import { webDarkTheme, webLightTheme, type Theme as FluentTheme } from '@fluentui/react-components';

export type ThemeCfg = {
  accent: string;
  mode: 'system' | 'light' | 'dark';
  page_bg: string;
  card_bg: string;
  hero_bg: string;
  card_style: 'soft' | 'outline' | 'shadow' | 'flat';
  font: string;
  font_url: string;
  custom_css: string;
  custom_js: string;
};

export const DEFAULT_THEME: ThemeCfg = {
  accent: '#0f6cbd', mode: 'system', page_bg: '', card_bg: '', hero_bg: '',
  card_style: 'soft', font: '', font_url: '', custom_css: '', custom_js: '',
};

function clampHex(hex: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#0f6cbd';
}

/** 颜色明暗调整（生成 hover/pressed 色阶） */
export function shade(hex: string, amt: number): string {
  const h = clampHex(hex).slice(1);
  const n = parseInt(h, 16);
  const ch = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
  const r = ch(((n >> 16) & 255) * (1 + amt));
  const g = ch(((n >> 8) & 255) * (1 + amt));
  const b = ch((n & 255) * (1 + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function isDark(themeMode: string, userPref: string, prefersDark: boolean): boolean {
  const u = userPref || 'auto';
  if (u === 'light') return false;
  if (u === 'dark') return true;
  if (themeMode === 'light') return false;
  if (themeMode === 'dark') return true;
  return prefersDark;
}

export function fluentTheme(accent: string, dark: boolean): FluentTheme {
  const base = { ...(dark ? webDarkTheme : webLightTheme) } as FluentTheme & Record<string, string>;
  const c = clampHex(accent);
  const overrides: Record<string, string> = {
    colorBrandBackground: c,
    colorBrandBackgroundHover: shade(c, dark ? 0.25 : -0.15),
    colorBrandBackgroundPressed: shade(c, -0.3),
    colorBrandForeground1: c,
    colorBrandForegroundHover: shade(c, dark ? 0.3 : -0.2),
    colorBrandForegroundOnPrimary: '#ffffff',
    colorBrandBackground2: dark ? shade(c, -0.5) : '#ebf3fc',
    colorBrandStroke1: c,
    colorBrandBorderActive: c,
    colorCompoundBrandBackground: c,
    colorCompoundBrandForeground1: c,
    colorCompoundBrandStroke: c,
  };
  return Object.assign(base, overrides) as FluentTheme;
}

function toBg(v: string): string {
  if (/^(https?:|data:|\/\/)/.test(v)) return `url("${v}") center / cover no-repeat`;
  return v;
}

/** 写入全站 CSS 变量与背景/字体 */
export function applyDomTheme(cfg: ThemeCfg, dark: boolean, title: string) {
  const root = document.documentElement;
  root.dataset.wrTheme = dark ? 'dark' : 'light';
  root.style.setProperty('--brand', cfg.accent);
  root.style.setProperty('--brand-deep', shade(cfg.accent, -0.35));
  root.style.setProperty('--brand-soft', dark ? shade(cfg.accent, -0.55) : '#e5f0fc');
  const setOr = (name: string, v: string) => (v ? root.style.setProperty(name, toBg(v)) : root.style.removeProperty(name));
  setOr('--page-bg', cfg.page_bg);
  setOr('--card-bg', cfg.card_bg);
  setOr('--hero-bg', cfg.hero_bg);
  if (!cfg.page_bg) root.style.setProperty('--page-bg', dark ? '#101418' : '#f6f8fb');
  if (!cfg.card_bg) root.style.setProperty('--card-bg', dark ? '#171d24' : '#ffffff');
  document.body.classList.toggle('wr-card-outline', cfg.card_style === 'outline');
  document.body.classList.toggle('wr-card-shadow', cfg.card_style === 'shadow');
  document.body.classList.toggle('wr-card-flat', cfg.card_style === 'flat');
  if (cfg.font) {
    root.style.setProperty('--app-font', cfg.font);
  } else {
    root.style.removeProperty('--app-font');
  }
  const fl = document.getElementById('wr-font-link');
  if (cfg.font_url) {
    let el = fl as HTMLStyleElement | null;
    if (!el || el.tagName !== 'STYLE') {
      el?.remove();
      el = document.createElement('style');
      el.id = 'wr-font-link';
      document.head.appendChild(el);
    }
    el.textContent = `@import url('${cfg.font_url.replace(/'/g, '')}');`;
  } else fl?.remove();
  document.title = title;
}

let jsInjected = false;

/** 自定义 CSS / JS 注入（管理员可信内容） */
export function injectThemeAssets(cfg: ThemeCfg) {
  const s = document.getElementById('wr-custom-css') || (() => {
    const el = document.createElement('style');
    el.id = 'wr-custom-css';
    document.head.appendChild(el);
    return el;
  })();
  s.textContent = cfg.custom_css || '';
  if (!jsInjected && cfg.custom_js) {
    jsInjected = true;
    try {
      const fn = new Function(cfg.custom_js);
      fn();
    } catch (e) {
      console.warn('custom js error', e);
    }
  }
}
