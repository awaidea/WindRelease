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
  nickname?: string;
  avatar: string;
  provider?: string;
  profile_url?: string;
};

export type AdminSession = {
  role: 'admin';
  exp: number;
  nick?: string;
};

export type OAuthProvider = {
  id: string;
  name: string;
  client_id: string;
  client_secret: string;
  authorize_url: string;
  token_url: string;
  userinfo_url: string;
  scope: string;
  profile_url: string;
  id_field: string;
  login_field: string;
  name_field: string;
  avatar_field: string;
};
