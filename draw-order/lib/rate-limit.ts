import { sql } from "./db";

function asDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function assertNotLocked(bucketKey: string): Promise<void> {
  const rows = await sql<{ locked_until: string | Date | null }>(
    "select locked_until from rate_limits where bucket_key = $1 limit 1",
    [bucketKey],
  );
  const lockedUntil = asDate(rows[0]?.locked_until);
  if (lockedUntil && lockedUntil.getTime() > Date.now()) {
    throw new Error("rate_limited");
  }
}

/** 失败探测限速：窗口内失败次数超限则锁定 */
export async function recordAuthFailure(
  bucketKey: string,
  opts: { windowMs: number; maxFails: number; lockMs: number },
): Promise<void> {
  const now = Date.now();
  const rows = await sql<{
    fail_count: number;
    window_start: string | Date;
    locked_until: string | Date | null;
  }>("select fail_count, window_start, locked_until from rate_limits where bucket_key = $1 limit 1", [
    bucketKey,
  ]);

  const row = rows[0];
  if (!row) {
    await sql(
      `insert into rate_limits (bucket_key, fail_count, window_start, locked_until)
       values ($1, 1, now(), null)
       on conflict (bucket_key) do update set fail_count = 1, window_start = now(), locked_until = null`,
      [bucketKey],
    );
    return;
  }

  const lockedUntil = asDate(row.locked_until);
  if (lockedUntil && lockedUntil.getTime() > now) {
    throw new Error("rate_limited");
  }

  const windowStart = asDate(row.window_start)?.getTime() ?? now;
  let failCount = Number(row.fail_count) || 0;
  if (now - windowStart > opts.windowMs) {
    failCount = 0;
  }
  failCount += 1;

  const locked =
    failCount >= opts.maxFails ? new Date(now + opts.lockMs).toISOString() : null;

  await sql(
    `insert into rate_limits (bucket_key, fail_count, window_start, locked_until)
     values ($1, $2, $3, $4)
     on conflict (bucket_key) do update
       set fail_count = excluded.fail_count,
           window_start = excluded.window_start,
           locked_until = excluded.locked_until`,
    [
      bucketKey,
      failCount,
      now - windowStart > opts.windowMs ? new Date(now).toISOString() : new Date(windowStart).toISOString(),
      locked,
    ],
  );

  if (locked) throw new Error("rate_limited");
}

export async function clearAuthFailures(bucketKey: string): Promise<void> {
  await sql("delete from rate_limits where bucket_key = $1", [bucketKey]);
}

/** 建场配额：每 IP 每小时最多 N 场（防刷库，正常发起人不易触达） */
export async function assertCreateQuota(
  bucketKey: string,
  opts: { windowMs: number; maxCreates: number },
): Promise<void> {
  const now = Date.now();
  const rows = await sql<{ create_count: number; window_start: string | Date }>(
    "select create_count, window_start from create_quota where bucket_key = $1 limit 1",
    [bucketKey],
  );
  const row = rows[0];
  if (!row) {
    await sql(
      `insert into create_quota (bucket_key, create_count, window_start)
       values ($1, 1, now())
       on conflict (bucket_key) do update set create_count = 1, window_start = now()`,
      [bucketKey],
    );
    return;
  }

  const windowStart = asDate(row.window_start)?.getTime() ?? now;
  let count = Number(row.create_count) || 0;
  if (now - windowStart > opts.windowMs) {
    count = 0;
  }
  count += 1;
  if (count > opts.maxCreates) {
    throw new Error("create_quota");
  }

  await sql(
    `insert into create_quota (bucket_key, create_count, window_start)
     values ($1, $2, $3)
     on conflict (bucket_key) do update
       set create_count = excluded.create_count,
           window_start = excluded.window_start`,
    [
      bucketKey,
      count,
      now - windowStart > opts.windowMs ? new Date(now).toISOString() : new Date(windowStart).toISOString(),
    ],
  );
}
