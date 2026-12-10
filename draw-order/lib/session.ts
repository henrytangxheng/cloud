import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getWecomConfig } from "./config";
import type { SessionUser } from "./types";

const COOKIE_NAME = "draw_order_session";
const MAX_AGE = 60 * 60 * 24 * 7;

function signingKey(): string {
  return getWecomConfig()?.secret || "demo-only-not-for-production";
}

function sign(payload: string): string {
  return createHmac("sha256", signingKey()).update(payload).digest("base64url");
}

function encode(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function decode(raw: string): SessionUser | null {
  try {
    const [payload, signature] = raw.split(".");
    if (!payload || !signature) return null;
    const expected = sign(payload);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
    if (!parsed?.id || !parsed?.name) return null;
    return {
      id: String(parsed.id),
      name: String(parsed.name),
      avatar: typeof parsed.avatar === "string" ? parsed.avatar : "",
    };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(COOKIE_NAME)?.value;
  if (!raw) return null;
  return decode(raw);
}

export async function setSessionUser(user: SessionUser): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE_NAME, encode(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSessionUser(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export function oauthStateCookieOptions(value: string) {
  return {
    name: "draw_order_oauth_state",
    value,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };
}
