import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/client-ip";
import { LIMITS, claimNumber } from "@/lib/lottery";
import {
  assertNotLocked,
  clearAuthFailures,
  recordAuthFailure,
} from "@/lib/rate-limit";
import { assertSameSiteMutation } from "@/lib/request-guard";
import {
  openParticipantBinding,
  participantCookieName,
  readCookie,
} from "@/lib/tokens";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const headers = { "cache-control": "private, no-store" };
  const { code } = await ctx.params;
  const ip = getClientIp(request);
  const bucket = `claim:${code}:${ip}`;

  let accessKey = "";
  try {
    assertSameSiteMutation(request);
    const body = (await request.json()) as { keyword?: unknown; accessKey?: unknown };
    const raw =
      typeof body.accessKey === "string"
        ? body.accessKey
        : typeof body.keyword === "string"
          ? body.keyword
          : "";
    accessKey = raw.slice(0, 40);
  } catch (error) {
    const message = error instanceof Error ? error.message : "invalid_body";
    if (message === "csrf_rejected") {
      return NextResponse.json({ error: "csrf_rejected" }, { status: 403, headers });
    }
    return NextResponse.json({ error: "invalid_body" }, { status: 400, headers });
  }

  try {
    await assertNotLocked(bucket);

    const binding = await openParticipantBinding(
      readCookie(request, participantCookieName(code)),
    );
    if (!binding || binding.drawCode !== code) {
      return NextResponse.json({ error: "binding_required" }, { status: 401, headers });
    }
    if (accessKey.trim() && binding.accessKey !== accessKey.trim()) {
      return NextResponse.json({ error: "binding_mismatch" }, { status: 403, headers });
    }

    const result = await claimNumber(code, binding.accessKey, {
      accessKey: binding.accessKey,
      keywordKey: binding.keywordKey,
      bindingId: binding.bindingId,
    });
    await clearAuthFailures(bucket);

    return NextResponse.json(
      {
        number: result.number,
        label: result.label,
        created: result.created,
        completed: result.completed,
        board: result.board,
      },
      { headers },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "claim_failed";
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
    const map: Record<string, number> = {
      invalid_keyword: 400,
      keyword_not_found: 403,
      binding_mismatch: 403,
      binding_required: 401,
      bound_elsewhere: 409,
      reserved_elsewhere: 409,
      not_found: 404,
      completed: 409,
      draws_full: 409,
      rate_limited: 429,
      csrf_rejected: 403,
    };
    return NextResponse.json(
      { error: message },
      { status: map[message] ?? 500, headers },
    );
  }
}
