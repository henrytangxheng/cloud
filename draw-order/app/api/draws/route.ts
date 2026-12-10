import { NextResponse } from "next/server";
import { createDraw } from "@/lib/lottery";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const headers = { "cache-control": "private, no-store" };

  let size = 0;
  try {
    const body = (await request.json()) as { size?: unknown };
    size = Number(body.size);
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
    const draw = await createDraw(size);
    return NextResponse.json(
      {
        code: draw.code,
        size: draw.size,
        path: `/d/${draw.code}`,
        managePath: `/d/${draw.code}/manage?t=${encodeURIComponent(draw.hostToken)}`,
        hostToken: draw.hostToken,
      },
      { headers },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "invalid_size") {
      return NextResponse.json({ error: "invalid_size" }, { status: 400, headers });
    }
    return NextResponse.json({ error: "create_failed" }, { status: 500, headers });
  }
}
