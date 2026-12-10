import { NextResponse } from "next/server";
import { buildDrawView, getDrawByCode, isHostForDraw } from "@/lib/lottery";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;
  const draw = await getDrawByCode(code);
  if (!draw) {
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  }

  const url = new URL(request.url);
  const hostToken = url.searchParams.get("t") || url.searchParams.get("host");
  const isHost = isHostForDraw(draw, hostToken);
  const view = await buildDrawView(draw, isHost);
  return NextResponse.json(view, { headers });
}
