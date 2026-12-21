import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const cache = globalThis as unknown as { drawHmacSecret?: string };

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

/** 动态读取，避免打包器把缺失的环境变量固化成空值 */
function envSecret(): string {
  return String(process.env["DRAW_TOKEN_SECRET"] ?? "").trim();
}

async function ensureSigningTable(): Promise<void> {
  await sql(`create table if not exists app_kv (
    key text primary key,
    value text not null,
    created_at timestamptz not null default now()
  )`);
}

async function loadOrCreateDbSecret(): Promise<string> {
  await ensureSigningTable();

  const existing = await sql<{ value: string }>(
    "select value from app_kv where key = $1 limit 1",
    ["hmac_secret"],
  );
  if (existing[0]?.value && existing[0].value.length >= 16) {
    return existing[0].value;
  }

  const generated = randomBytes(32).toString("base64url");
  await sql(
    `insert into app_kv (key, value) values ($1, $2)
     on conflict (key) do nothing`,
    ["hmac_secret", generated],
  );
  const again = await sql<{ value: string }>(
    "select value from app_kv where key = $1 limit 1",
    ["hmac_secret"],
  );
  const value = again[0]?.value?.trim() ?? "";
  if (value.length < 16) {
    throw new Error("signing_secret_unavailable");
  }
  return value;
}

/**
 * 签名密钥：优先足够长的 DRAW_TOKEN_SECRET；否则用数据库中持久化的随机密钥。
 * 源码不含字面量回退密钥。
 */
export async function getSigningSecret(): Promise<string> {
  if (cache.drawHmacSecret) return cache.drawHmacSecret;

  const fromEnv = envSecret();
  if (fromEnv.length >= 16) {
    cache.drawHmacSecret = fromEnv;
    return fromEnv;
  }

  try {
    const fromDb = await loadOrCreateDbSecret();
    cache.drawHmacSecret = fromDb;
    return fromDb;
  } catch {
    throw new Error("signing_secret_unavailable");
  }
}

async function sign(payload: string): Promise<string> {
  const secret = await getSigningSecret();
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

async function verify(payload: string, signature: string): Promise<boolean> {
  const expected = await sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type ParticipantBinding = {
  drawCode: string;
  accessKey: string;
  keywordKey: string;
  bindingId: string;
  exp: number;
};

export async function sealParticipantBinding(data: ParticipantBinding): Promise<string> {
  const payload = b64url(JSON.stringify(data));
  return `${payload}.${await sign(payload)}`;
}

export async function openParticipantBinding(
  raw: string | undefined | null,
): Promise<ParticipantBinding | null> {
  if (!raw) return null;
  try {
    const [payload, signature] = raw.split(".");
    if (!payload || !signature || !(await verify(payload, signature))) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as ParticipantBinding;
    if (
      !parsed.drawCode ||
      !parsed.accessKey ||
      !parsed.keywordKey ||
      !parsed.bindingId ||
      !parsed.exp
    ) {
      return null;
    }
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie") || "";
  const hit = header
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${name}=`));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}

export function participantCookieName(code: string): string {
  return `draw_part_${code}`;
}

export function hostCookieName(code: string): string {
  return `draw_host_${code}`;
}

export async function sealHostProof(code: string, hostToken: string): Promise<string> {
  const payload = b64url(
    JSON.stringify({ code, hostToken, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 }),
  );
  return `${payload}.${await sign(payload)}`;
}

export async function openHostProof(
  raw: string | undefined | null,
): Promise<{ code: string; hostToken: string } | null> {
  if (!raw) return null;
  try {
    const [payload, signature] = raw.split(".");
    if (!payload || !signature || !(await verify(payload, signature))) return null;
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      code?: string;
      hostToken?: string;
      exp?: number;
    };
    if (!parsed.code || !parsed.hostToken || !parsed.exp || parsed.exp < Date.now()) return null;
    return { code: parsed.code, hostToken: parsed.hostToken };
  } catch {
    return null;
  }
}

/** 从 Cookie / 请求头 / JSON 体读取管理令牌（不依赖长期 URL query） */
export async function readHostToken(
  request: Request,
  code: string,
  bodyToken?: unknown,
): Promise<string | null> {
  const headerToken = request.headers.get("x-draw-host-token")?.trim();
  if (headerToken) return headerToken;

  if (typeof bodyToken === "string" && bodyToken.trim()) return bodyToken.trim();

  const proof = await openHostProof(readCookie(request, hostCookieName(code)));
  if (proof && proof.code === code) return proof.hostToken;

  return null;
}
