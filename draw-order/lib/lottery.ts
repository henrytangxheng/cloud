import { randomInt } from "node:crypto";
import { sql, withTransaction } from "./db";
import { randomId, randomToken } from "./ids";
import { displayKeyword, isValidKeyword, normalizeKeyword } from "./keyword";

export type DrawRow = {
  id: string;
  code: string;
  size: number;
  host_token: string;
  created_at: string | Date;
};

export type EntryRow = {
  draw_id: string;
  keyword_key: string;
  keyword_label: string;
  number: number;
  drawn_at: string | Date;
};

export type PublicEntry = {
  keyword: string;
  number: number;
  drawnAt: string;
};

export type DrawView = {
  code: string;
  size: number;
  remaining: number;
  complete: boolean;
  isHost: boolean;
  entries: PublicEntry[];
};

function toIso(value: string | Date): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function mapEntry(row: EntryRow): PublicEntry {
  return {
    keyword: row.keyword_label,
    number: row.number,
    drawnAt: toIso(row.drawn_at),
  };
}

export async function createDraw(size: number): Promise<{
  code: string;
  hostToken: string;
  size: number;
}> {
  if (!Number.isInteger(size) || size < 2 || size > 200) {
    throw new Error("invalid_size");
  }

  const id = randomId();
  const code = randomToken(8);
  const hostToken = randomToken(24);

  await sql(
    `insert into draws (id, code, size, host_token)
     values ($1, $2, $3, $4)`,
    [id, code, size, hostToken],
  );

  return { code, hostToken, size };
}

export async function getDrawByCode(code: string): Promise<DrawRow | null> {
  const rows = await sql<DrawRow>("select * from draws where code = $1 limit 1", [code]);
  return rows[0] ?? null;
}

export async function listEntries(drawId: string): Promise<EntryRow[]> {
  return sql<EntryRow>(
    "select * from draw_entries where draw_id = $1 order by number asc",
    [drawId],
  );
}

export async function buildDrawView(draw: DrawRow, isHost: boolean): Promise<DrawView> {
  const entries = (await listEntries(draw.id)).map(mapEntry);
  const remaining = draw.size - entries.length;
  return {
    code: draw.code,
    size: draw.size,
    remaining,
    complete: remaining <= 0,
    isHost,
    entries,
  };
}

export async function lookupEntry(
  drawId: string,
  keywordRaw: string,
): Promise<PublicEntry | null> {
  if (!isValidKeyword(keywordRaw)) return null;
  const key = normalizeKeyword(keywordRaw);
  const rows = await sql<EntryRow>(
    "select * from draw_entries where draw_id = $1 and keyword_key = $2 limit 1",
    [drawId, key],
  );
  return rows[0] ? mapEntry(rows[0]) : null;
}

/**
 * 原子领取号码：锁 draws 行，crypto 从剩余集合选号。
 * 同一归一化关键字再次请求返回已有号码；空关键字直接拒绝。
 */
export async function claimNumber(
  code: string,
  keywordRaw: string,
): Promise<{ number: number; keyword: string; created: boolean }> {
  if (!isValidKeyword(keywordRaw)) {
    throw new Error("invalid_keyword");
  }

  const key = normalizeKeyword(keywordRaw);
  const label = displayKeyword(keywordRaw);

  return withTransaction(async (query) => {
    const draws = await query<DrawRow>("select * from draws where code = $1 for update", [code]);
    const draw = draws[0];
    if (!draw) throw new Error("not_found");

    const existing = await query<EntryRow>(
      "select * from draw_entries where draw_id = $1 and keyword_key = $2 limit 1",
      [draw.id, key],
    );
    if (existing[0]) {
      return {
        number: existing[0].number,
        keyword: existing[0].keyword_label,
        created: false,
      };
    }

    const taken = await query<{ number: number }>(
      "select number from draw_entries where draw_id = $1",
      [draw.id],
    );
    const used = new Set(taken.map((r) => r.number));
    const available: number[] = [];
    for (let n = 1; n <= draw.size; n += 1) {
      if (!used.has(n)) available.push(n);
    }
    if (available.length === 0) throw new Error("draws_full");

    const pick = available[randomInt(available.length)]!;

    try {
      await query(
        `insert into draw_entries (draw_id, keyword_key, keyword_label, number)
         values ($1, $2, $3, $4)`,
        [draw.id, key, label, pick],
      );
    } catch {
      const again = await query<EntryRow>(
        "select * from draw_entries where draw_id = $1 and keyword_key = $2 limit 1",
        [draw.id, key],
      );
      if (again[0]) {
        return {
          number: again[0].number,
          keyword: again[0].keyword_label,
          created: false,
        };
      }
      throw new Error("claim_conflict");
    }

    return { number: pick, keyword: label, created: true };
  });
}

export function isHostForDraw(draw: DrawRow, hostToken: string | null | undefined): boolean {
  return !!hostToken && hostToken === draw.host_token;
}
