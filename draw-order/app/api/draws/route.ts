import { NextResponse } from "next/server";
import { createDraw } from "@/lib/lottery";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const headers = { "cache-control": "private, no-store" };

  let keywords: string[] | string = [];
  try {
    const body = (await request.json()) as {
      keywords?: unknown;
      text?: unknown;
    };
    if (Array.isArray(body.keywords)) {
      keywords = body.keywords.map((k) => String(k));
    } else if (typeof body.keywords === "string") {
      keywords = body.keywords;
    } else if (typeof body.text === "string") {
      keywords = body.text;
    } else {
      return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
    }
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
    const draw = await createDraw({ keywords });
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
    const message = error instanceof Error ? error.message : "create_failed";
    if (message.startsWith("keywords_")) {
      return NextResponse.json({ error: message }, { status: 400, headers });
    }
    return NextResponse.json({ error: "create_failed" }, { status: 500, headers });
  }
}
