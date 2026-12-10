import { NextResponse } from "next/server";
import { buildPublicView, getDrawByCode } from "@/lib/lottery";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

/** 公开进度：永不返回结果榜或抽签口令 */
export async function GET(_request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;
  const draw = await getDrawByCode(code);
  if (!draw) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  }
  return NextResponse.json(await buildPublicView(draw), { headers });
}
