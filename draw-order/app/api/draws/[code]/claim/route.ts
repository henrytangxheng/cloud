import { NextResponse } from "next/server";
import { isValidKeyword } from "@/lib/keyword";
import { claimNumber } from "@/lib/lottery";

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

  // 服务端强制拒绝空/纯空白关键字，不依赖前端
  if (!isValidKeyword(keyword)) {
    return NextResponse.json({ error: "invalid_keyword" }, { status: 400, headers });
  }

  try {
    const result = await claimNumber(code, keyword);
    return NextResponse.json(result, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "claim_failed";
    if (message === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404, headers });
    }
    if (message === "invalid_keyword") {
      return NextResponse.json({ error: "invalid_keyword" }, { status: 400, headers });
    }
    if (message === "draws_full") {
      return NextResponse.json({ error: "draws_full" }, { status: 409, headers });
    }
    return NextResponse.json({ error: "claim_failed" }, { status: 500, headers });
  }
}
