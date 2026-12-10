import { NextResponse } from "next/server";
import { getWecomConfig } from "@/lib/config";
import { setSessionUser } from "@/lib/session";
import { exchangeCodeForUser, resolveAppBaseUrl } from "@/lib/wecom";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = getWecomConfig();
  const url = new URL(request.url);
  const base = config ? resolveAppBaseUrl(request, config) : url.origin;

  if (!config) {
    return NextResponse.redirect(`${base}/?error=not_configured`);
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieHeader = request.headers.get("cookie") ?? "";
  const expected = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith("draw_order_oauth_state="))
    ?.slice("draw_order_oauth_state=".length);

  if (!code || !state || !expected || state !== expected) {
    return NextResponse.redirect(`${base}/?error=oauth_state`);
  }

  try {
    const user = await exchangeCodeForUser(config, code);
    await setSessionUser(user);
    const response = NextResponse.redirect(`${base}/`);
    response.cookies.set("draw_order_oauth_state", "", {
      httpOnly: true,
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.redirect(`${base}/?error=oauth_failed`);
  }
}
