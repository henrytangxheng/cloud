import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/client-ip";
import { LIMITS, createDraw } from "@/lib/lottery";
import { assertCreateQuota } from "@/lib/rate-limit";
import { assertSameSiteMutation } from "@/lib/request-guard";
import { getSigningSecret, hostCookieName, sealHostProof } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const headers = { "cache-control": "private, no-store" };
  const ip = getClientIp(request);

  let keywords: string[] | string = [];
  try {
    assertSameSiteMutation(request);
    const body = (await request.json()) as { keywords?: unknown; text?: unknown };
    if (Array.isArray(body.keywords)) {
      if (body.keywords.length > LIMITS.maxKeywords) {
        return NextResponse.json({ error: "keywords_too_many" }, { status: 400, headers });
      }
      keywords = body.keywords.map((k) => String(k).slice(0, 40));
    } else if (typeof body.keywords === "string") {
      keywords = body.keywords.slice(0, 20_000);
    } else if (typeof body.text === "string") {
      keywords = body.text.slice(0, 20_000);
    } else {
      return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid_body";
    if (message === "csrf_rejected") {
      return NextResponse.json({ error: "csrf_rejected" }, { status: 403, headers });
    }
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
    await getSigningSecret();
    await assertCreateQuota(`create:${ip}`, {
      windowMs: 60 * 60 * 1000,
      maxCreates: LIMITS.createPerHour,
    });
    const draw = await createDraw({ keywords });
    const response = NextResponse.json(
      {
        code: draw.code,
        size: draw.size,
        path: `/d/${draw.code}`,
        managePath: `/d/${draw.code}/manage`,
        hostToken: draw.hostToken,
        distribution: draw.distribution,
        distributionText: draw.distribution
          .map((d) => `${d.label} 抽签口令：${d.accessKey}`)
          .join("\n"),
      },
      { headers },
    );
    // 发起人浏览器写入管理 Cookie，避免令牌长期挂在 URL
    response.cookies.set(
      hostCookieName(draw.code),
      await sealHostProof(draw.code, draw.hostToken),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      },
    );
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "create_failed";
    if (message === "create_quota") {
      return NextResponse.json({ error: "create_quota" }, { status: 429, headers });
    }
    if (message === "signing_secret_unavailable") {
      return NextResponse.json({ error: "server_misconfigured" }, { status: 500, headers });
    }
    if (message.startsWith("keywords_")) {
      return NextResponse.json({ error: message }, { status: 400, headers });
    }
    return NextResponse.json({ error: "create_failed" }, { status: 500, headers });
  }
}
