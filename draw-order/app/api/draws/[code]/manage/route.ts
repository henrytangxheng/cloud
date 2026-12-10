import { NextResponse } from "next/server";
import {
  buildManageView,
  deleteDraw,
  getDrawByCode,
  isHostForDraw,
  markCompleted,
  resetKeyword,
} from "@/lib/lottery";
import {
  hostCookieName,
  readHostToken,
  sealHostProof,
} from "@/lib/tokens";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;
  const draw = await getDrawByCode(code);
  if (!draw) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  }

  const token = readHostToken(request, code);
  if (!isHostForDraw(draw, token)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers });
  }

  const view = await buildManageView(draw);
  const response = NextResponse.json(view, { headers });
  // 刷新 Cookie，避免依赖 URL 令牌
  response.cookies.set(hostCookieName(code), sealHostProof(code, token!), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export async function POST(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;

  let action = "";
  let bodyToken: unknown;
  let keyword = "";
  try {
    const body = (await request.json()) as {
      action?: unknown;
      t?: unknown;
      hostToken?: unknown;
      keyword?: unknown;
    };
    action = typeof body.action === "string" ? body.action.slice(0, 32) : "";
    bodyToken = body.t ?? body.hostToken;
    keyword = typeof body.keyword === "string" ? body.keyword.slice(0, 40) : "";
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  const token = readHostToken(request, code, bodyToken);
  if (!token) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers });
  }

  try {
    if (action === "unlock") {
      // 用一次性粘贴的令牌写入 Cookie
      const draw = await getDrawByCode(code);
      if (!draw || !isHostForDraw(draw, token)) {
        return NextResponse.json({ error: "forbidden" }, { status: 403, headers });
      }
      const view = await buildManageView(draw);
      const response = NextResponse.json(view, { headers });
      response.cookies.set(hostCookieName(code), sealHostProof(code, token), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
      return response;
    }
    if (action === "reset") {
      const view = await resetKeyword(code, token, keyword);
      return NextResponse.json(view, { headers });
    }
    if (action === "complete") {
      const view = await markCompleted(code, token);
      return NextResponse.json(view, { headers });
    }
    if (action === "delete") {
      const result = await deleteDraw(code, token);
      const response = NextResponse.json(result, { headers });
      response.cookies.set(hostCookieName(code), "", { httpOnly: true, path: "/", maxAge: 0 });
      return response;
    }
    return NextResponse.json({ error: "invalid_action" }, { status: 400, headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "manage_failed";
    const map: Record<string, number> = {
      forbidden: 403,
      not_found: 404,
      invalid_keyword: 400,
      keyword_not_found: 404,
      completed: 409,
    };
    return NextResponse.json(
      { error: message },
      { status: map[message] ?? 500, headers },
    );
  }
}
