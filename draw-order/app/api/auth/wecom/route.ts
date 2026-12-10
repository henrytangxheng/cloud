import { NextResponse } from "next/server";
import { getWecomConfig } from "@/lib/config";
import { oauthStateCookieOptions } from "@/lib/session";
import { buildOAuthUrl, resolveAppBaseUrl } from "@/lib/wecom";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = getWecomConfig();
  if (!config) {
    return NextResponse.redirect(new URL("/?demo=1", request.url));
  }

  const state = crypto.randomUUID();
  const base = resolveAppBaseUrl(request, config);
  const redirectUri = `${base}/api/auth/wecom/callback`;
  const oauthUrl = buildOAuthUrl(config, redirectUri, state);

  const response = NextResponse.redirect(oauthUrl);
  const cookie = oauthStateCookieOptions(state);
  response.cookies.set(cookie.name, cookie.value, {
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    secure: cookie.secure,
    path: cookie.path,
    maxAge: cookie.maxAge,
  });
  return response;
}
