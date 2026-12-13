// 通用工具：ID、签名 Cookie、恒定时间比较
const encoder = new TextEncoder();

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

function b64url(input: string): string {
  return btoa(unescape(encodeURIComponent(input)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function unb64url(input: string): string {
  const b = input.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(escape(atob(b)));
}

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return [...new Uint8Array(sig)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** 将 JSON 载荷签名为 `body.mac`（HMAC-SHA256） */
export async function signPayload(obj: unknown, secret: string): Promise<string> {
  const body = b64url(JSON.stringify(obj));
  return `${body}.${await hmacHex(secret, body)}`;
}

/** 验签并解析；过期（exp 秒级时间戳）返回 null */
export async function verifyPayload<T>(token: string | undefined, secret: string): Promise<T | null> {
  if (!token || !token.includes('.')) return null;
  const [body, mac] = token.split('.', 2);
  const expected = await hmacHex(secret, body);
  if (!safeEqualHex(mac, expected)) return null;
  try {
    const payload = JSON.parse(unb64url(body)) as T & { exp?: number };
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** 定长十六进制的恒定时间比较 */
export function safeEqualHex(a = '', b = ''): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** 密码/邮箱恒定时间比较（先散列防长度泄漏） */
export async function safeEqualStr(a = '', b = ''): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Hex(a), sha256Hex(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha.charCodeAt(i) ^ hb.charCodeAt(i);
  return diff === 0;
}

export function str(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

export function isUrl(v: string): boolean {
  if (!v) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

/** 只允许站内跳转，防开放重定向 */
export function safeLocalPath(v: unknown): string {
  const p = str(v, 500);
  if (!p.startsWith('/') || p.startsWith('//') || p.includes('\\')) return '/';
  return p;
}

export function randHex(bytes: number): string {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  return [...arr].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export type CookieOpts = {
  maxAge?: number;
  httpOnly?: boolean;
  path?: string;
  secure?: boolean;
  sameSite?: 'Lax' | 'Strict' | 'None';
};

export function cookieHeader(name: string, value: string, opts: CookieOpts = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${opts.path ?? '/'}`);
  if (opts.maxAge != null) parts.push(`Max-Age=${opts.maxAge}`);
  if (opts.httpOnly !== false) parts.push('HttpOnly');
  parts.push(`SameSite=${opts.sameSite ?? 'Lax'}`);
  if (opts.secure !== false) parts.push('Secure');
  return parts.join('; ');
}

export function parseCookies(req: Request): Record<string, string> {
  const out: Record<string, string> = {};
  const raw = req.headers.get('Cookie') || '';
  for (const kv of raw.split(/;\s*/)) {
    const i = kv.indexOf('=');
    if (i > 0) out[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1));
  }
  return out;
}
