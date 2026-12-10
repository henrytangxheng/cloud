import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/client-ip";
import { randomId } from "@/lib/ids";
import { LIMITS, enterWithAccessKey, getDrawByCode } from "@/lib/lottery";
import {
  assertNotLocked,
  clearAuthFailures,
  recordAuthFailure,
} from "@/lib/rate-limit";
import {
  openParticipantBinding,
  participantCookieName,
  readCookie,
  sealParticipantBinding,
} from "@/lib/tokens";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;
  const ip = getClientIp(request);
  const bucket = `enter:${code}:${ip}`;

  let accessKey = "";
  try {
    const body = (await request.json()) as { keyword?: unknown; accessKey?: unknown };
    const raw =
      typeof body.accessKey === "string"
        ? body.accessKey
        : typeof body.keyword === "string"
          ? body.keyword
          : "";
    accessKey = raw.slice(0, 40);
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
    await assertNotLocked(bucket);
    if (!accessKey.trim()) {
      await recordAuthFailure(bucket, {
        windowMs: LIMITS.failWindowMs,
        maxFails: LIMITS.maxFails,
        lockMs: LIMITS.lockMs,
      });
      return NextResponse.json({ error: "invalid_keyword" }, { status: 400, headers });
    }

    const draw = await getDrawByCode(code);
    if (!draw) {
      return NextResponse.json({ error: "not_found" }, { status: 404, headers });
    }

    const cookieName = participantCookieName(code);
    const existing = openParticipantBinding(readCookie(request, cookieName));
    const existingMatch =
      existing && existing.drawCode === code
        ? { accessKey: existing.accessKey, keywordKey: existing.keywordKey }
        : null;

    const result = await enterWithAccessKey(code, accessKey, existingMatch);
    await clearAuthFailures(bucket);

    const bindingId =
      existing && existing.accessKey === result.accessKey && existing.drawCode === code
        ? existing.bindingId
        : randomId();

    const response = NextResponse.json(
      {
        label: result.label,
        drawn: result.drawn,
        number: result.number,
        boundElsewhere: result.boundElsewhere,
        size: result.size,
        drawnCount: result.drawnCount,
        remaining: result.remaining,
        completed: result.completed,
        board: result.board,
        canClaim: result.canClaim,
      },
      { headers },
    );

    response.cookies.set(
      cookieName,
      sealParticipantBinding({
        drawCode: code,
        accessKey: result.accessKey,
        keywordKey: result.keywordKey,
        bindingId,
        exp: Date.now() + LIMITS.bindingTtlMs,
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: Math.floor(LIMITS.bindingTtlMs / 1000),
      },
    );
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "enter_failed";
    if (message === "keyword_not_found" || message === "invalid_keyword") {
      try {
        await recordAuthFailure(bucket, {
          windowMs: LIMITS.failWindowMs,
          maxFails: LIMITS.maxFails,
          lockMs: LIMITS.lockMs,
        });
      } catch (rateError) {
        if (rateError instanceof Error && rateError.message === "rate_limited") {
          return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
        }
      }
    }
    if (message === "rate_limited") {
      return NextResponse.json({ error: "rate_limited" }, { status: 429, headers });
    }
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
