import { getWecomConfig, type WecomConfig } from "./config";
import type { Participant, SessionUser } from "./types";

type TokenCache = { token: string; expiresAt: number };

const globalCache = globalThis as unknown as { wecomToken?: TokenCache };

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`WeCom request failed: ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function getAccessToken(config: WecomConfig): Promise<string> {
  const now = Date.now();
  if (globalCache.wecomToken && globalCache.wecomToken.expiresAt > now + 60_000) {
    return globalCache.wecomToken.token;
  }

  const url = new URL("https://qyapi.weixin.qq.com/cgi-bin/gettoken");
  url.searchParams.set("corpid", config.corpId);
  url.searchParams.set("corpsecret", config.secret);

  const data = await fetchJson<{
    errcode?: number;
    errmsg?: string;
    access_token?: string;
    expires_in?: number;
  }>(url.toString());

  if (!data.access_token) {
    throw new Error(data.errmsg || "failed to get access_token");
  }

  globalCache.wecomToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in ?? 7200) * 1000,
  };
  return data.access_token;
}

export function buildOAuthUrl(config: WecomConfig, redirectUri: string, state: string): string {
  const url = new URL("https://open.weixin.qq.com/connect/oauth2/authorize");
  url.searchParams.set("appid", config.corpId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "snsapi_base");
  url.searchParams.set("agentid", config.agentId);
  url.searchParams.set("state", state);
  return `${url.toString()}#wechat_redirect`;
}

export async function exchangeCodeForUser(
  config: WecomConfig,
  code: string,
): Promise<SessionUser> {
  const token = await getAccessToken(config);
  const infoUrl = new URL("https://qyapi.weixin.qq.com/cgi-bin/user/getuserinfo");
  infoUrl.searchParams.set("access_token", token);
  infoUrl.searchParams.set("code", code);

  const info = await fetchJson<{
    errcode?: number;
    errmsg?: string;
    UserId?: string;
    userid?: string;
  }>(infoUrl.toString());

  const userId = info.UserId || info.userid;
  if (!userId) {
    throw new Error(info.errmsg || "oauth code exchange failed");
  }

  const detailUrl = new URL("https://qyapi.weixin.qq.com/cgi-bin/user/get");
  detailUrl.searchParams.set("access_token", token);
  detailUrl.searchParams.set("userid", userId);

  const detail = await fetchJson<{
    errcode?: number;
    errmsg?: string;
    name?: string;
    avatar?: string;
    userid?: string;
  }>(detailUrl.toString());

  if (detail.errcode && detail.errcode !== 0) {
    throw new Error(detail.errmsg || "failed to load user");
  }

  return {
    id: detail.userid || userId,
    name: detail.name || userId,
    avatar: detail.avatar || "",
  };
}

export async function listDepartmentMembers(config?: WecomConfig | null): Promise<Participant[]> {
  const cfg = config ?? getWecomConfig();
  if (!cfg) return [];

  const token = await getAccessToken(cfg);
  const url = new URL("https://qyapi.weixin.qq.com/cgi-bin/user/list");
  url.searchParams.set("access_token", token);
  url.searchParams.set("department_id", cfg.departmentId);
  url.searchParams.set("fetch_child", "1");

  const data = await fetchJson<{
    errcode?: number;
    errmsg?: string;
    userlist?: Array<{
      userid: string;
      name: string;
      avatar?: string;
      status?: number;
    }>;
  }>(url.toString());

  if (data.errcode && data.errcode !== 0) {
    throw new Error(data.errmsg || "failed to list members");
  }

  return (data.userlist ?? [])
    .filter((u) => u.status === undefined || u.status === 1)
    .map((u) => ({
      id: u.userid,
      name: u.name,
      avatar: u.avatar || "",
    }));
}

/** 从请求推导对外可访问的应用根地址（用于 OAuth redirect_uri） */
export function resolveAppBaseUrl(request: Request, config: WecomConfig): string {
  if (config.appBaseUrl) {
    return config.appBaseUrl.replace(/\/$/, "");
  }

  const origin = request.headers.get("origin");
  if (origin && /^https?:\/\//i.test(origin)) {
    return origin.replace(/\/$/, "");
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).origin;
    } catch {
      /* ignore */
    }
  }

  // 发布主机可能改写 Host；作为最后回退
  return new URL(request.url).origin;
}
