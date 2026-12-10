import { NextResponse } from "next/server";
import { enterWithKeyword } from "@/lib/lottery";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;

  let keyword = "";
  try {
    const body = (await request.json()) as { keyword?: unknown };
    keyword = typeof body.keyword === "string" ? body.keyword : "";
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
    const result = await enterWithKeyword(code, keyword);
    return NextResponse.json(result, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "enter_failed";
    const map: Record<string, number> = {
      invalid_keyword: 400,
      keyword_not_found: 403,
      not_found: 404,
    };
    return NextResponse.json(
      { error: message },
      { status: map[message] ?? 500, headers },
    );
  }
}
