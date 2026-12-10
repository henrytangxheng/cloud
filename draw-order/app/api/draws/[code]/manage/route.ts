import { NextResponse } from "next/server";
import {
  buildManageView,
  deleteDraw,
  getDrawByCode,
  isHostForDraw,
  markCompleted,
  resetKeyword,
} from "@/lib/lottery";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

function readToken(request: Request, bodyToken?: unknown): string {
  const url = new URL(request.url);
  const fromQuery = url.searchParams.get("t") || url.searchParams.get("host") || "";
  if (fromQuery) return fromQuery;
  if (typeof bodyToken === "string") return bodyToken;
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

export async function GET(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;
  const draw = await getDrawByCode(code);
  if (!draw) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  }
  const token = readToken(request);
  if (!isHostForDraw(draw, token)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers });
  }
  const view = await buildManageView(draw);
  return NextResponse.json(view, { headers });
}

export async function POST(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;

  let action = "";
  let token = "";
  let keyword = "";
  try {
    const body = (await request.json()) as {
      action?: unknown;
      t?: unknown;
      hostToken?: unknown;
      keyword?: unknown;
    };
    action = typeof body.action === "string" ? body.action : "";
    token = readToken(request, body.t ?? body.hostToken);
    keyword = typeof body.keyword === "string" ? body.keyword : "";
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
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
      return NextResponse.json(result, { headers });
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
