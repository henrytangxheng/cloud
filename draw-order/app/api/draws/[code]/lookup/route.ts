import { NextResponse } from "next/server";
import { displayKeyword, isValidKeyword } from "@/lib/keyword";
import { getDrawByCode, listEntries, lookupEntry } from "@/lib/lottery";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

/** 用关键字查询是否已抽过；空关键字直接 400 */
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

  if (!isValidKeyword(keyword)) {
    return NextResponse.json({ error: "invalid_keyword" }, { status: 400, headers });
  }

  const draw = await getDrawByCode(code);
  if (!draw) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  }

  const entries = await listEntries(draw.id);
  const entry = await lookupEntry(draw.id, keyword);
  const remaining = draw.size - entries.length;

  return NextResponse.json(
    {
      keyword: displayKeyword(keyword),
      entry,
      remaining,
      size: draw.size,
      complete: remaining <= 0,
    },
    { headers },
  );
}
