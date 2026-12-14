/// <reference types="@cloudflare/workers-types" />

export interface Env {
  DB: D1Database;
  ASSETS: { fetch(request: Request | string | URL, init?: RequestInit): Promise<Response> };
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
}

export type GhUser = {
  id: string;
  login: string;
  name: string;
  avatar: string;
  provider?: string;
};

export type AdminSession = {
  role: 'admin';
  exp: number;
};

export type SignedPayload = AdminSession & GhUser & { exp: number };
