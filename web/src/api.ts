// 轻量 JSON API 封装与常用 hooks
import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function jsh<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: init?.body ? { 'content-type': 'application/json' } : undefined,
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error || `请求失败 (${res.status})`, res.status);
  return data as T;
}

export const api = {
  get: <T>(path: string) => jsh<T>(path),
  post: <T>(path: string, body?: unknown) => jsh<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  put: <T>(path: string, body: unknown) => jsh<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) => jsh<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  del: <T>(path: string) => jsh<T>(path, { method: 'DELETE' }),
};

export type Session = {
  admin: boolean;
  admin_email?: string;
  user: { id: string; login: string; name: string; avatar: string; provider?: string; profile_url?: string; nickname?: string } | null;
  nick?: string;
  providers?: { id: string; name: string }[];
  profile?: { kind: 'admin' | 'user'; name: string; avatar: string; provider?: string; login?: string; profile_url?: string; nickname?: string } | null;
  oauth_enabled?: boolean;
  oauth_name?: string;
  github_enabled?: boolean;
};

export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(Boolean(path));
  const reload = useCallback(() => {
    if (!path) return;
    setLoading(true);
    api
      .get<T>(path)
      .then((d) => {
        setData(d);
        setError('');
      })
      .catch((e: ApiError) => setError(e.message))
      .finally(() => setLoading(false));
  }, [path]);
  useEffect(() => reload(), [reload]);
  return { data, error, loading, reload, setData };
}

/** 简易路由：监听 pathname 变化 */
export function useRoute(): [string[], (to: string, replace?: boolean) => void] {
  const parse = () => window.location.pathname.split('/').filter(Boolean);
  const [segs, setSegs] = useState<string[]>(parse);
  useEffect(() => {
    const fn = () => setSegs(parse());
    window.addEventListener('popstate', fn);
    return () => window.removeEventListener('popstate', fn);
  }, []);
  const navRef = useRef(false);
  const nav = useCallback((to: string, replace = false) => {
    if (replace ? window.location.pathname === to : false) return;
    window.history[replace ? 'replaceState' : 'pushState']({}, '', to);
    setSegs(parse());
    navRef.current = true;
    window.scrollTo({ top: 0 });
  }, []);
  return [segs, nav];
}
