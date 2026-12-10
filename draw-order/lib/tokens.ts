import { createHmac, timingSafeEqual } from "node:crypto";

const FALLBACK_SECRET = "draw-order-dev-only-secret";

function secret(): string {
  return process.env.DRAW_TOKEN_SECRET?.trim() || FALLBACK_SECRET;
}

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function verify(payload: string, signature: string): boolean {
  const expected = sign(payload);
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

export function sealParticipantBinding(data: ParticipantBinding): string {
  const payload = b64url(JSON.stringify(data));
  return `${payload}.${sign(payload)}`;
}

export function openParticipantBinding(raw: string | undefined | null): ParticipantBinding | null {
  if (!raw) return null;
  try {
    const [payload, signature] = raw.split(".");
    if (!payload || !signature || !verify(payload, signature)) return null;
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

export function sealHostProof(code: string, hostToken: string): string {
  const payload = b64url(
    JSON.stringify({ code, hostToken, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 }),
  );
  return `${payload}.${sign(payload)}`;
}

export function openHostProof(raw: string | undefined | null): { code: string; hostToken: string } | null {
  if (!raw) return null;
  try {
    const [payload, signature] = raw.split(".");
    if (!payload || !signature || !verify(payload, signature)) return null;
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

/** 从 Cookie / 请求头 / JSON 体读取管理令牌（不再依赖长期 URL query） */
export function readHostToken(
  request: Request,
  code: string,
  bodyToken?: unknown,
): string | null {
  const headerToken = request.headers.get("x-draw-host-token")?.trim();
  if (headerToken) return headerToken;

  if (typeof bodyToken === "string" && bodyToken.trim()) return bodyToken.trim();

  const proof = openHostProof(readCookie(request, hostCookieName(code)));
  if (proof && proof.code === code) return proof.hostToken;

  return null;
}
