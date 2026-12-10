import { randomInt } from "node:crypto";
import { sql, withTransaction } from "./db";
import { randomId, randomToken } from "./ids";
import {
  isValidKeyword,
  normalizeKeyword,
  parseKeywordList,
} from "./keyword";

export type DrawRow = {
  id: string;
  code: string;
  size: number;
  host_token: string;
  completed: boolean;
  created_at: string | Date;
};

export type KeywordRow = {
  draw_id: string;
  keyword_key: string;
  keyword_label: string;
  sort_order: number;
  number: number | null;
  drawn_at: string | Date | null;
};

export type KeywordStatus = {
  keyword: string;
  key: string;
  number: number | null;
  drawnAt: string | null;
  drawn: boolean;
};

function toIso(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === 1;
}

function mapKeyword(row: KeywordRow): KeywordStatus {
  return {
    keyword: row.keyword_label,
    key: row.keyword_key,
    number: row.number,
    drawnAt: toIso(row.drawn_at),
    drawn: row.number != null,
  };
}

function allDrawn(keywords: KeywordRow[]): boolean {
  return keywords.length > 0 && keywords.every((k) => k.number != null);
}

/** 已完成 = 发起人标记完成，或全部关键字已抽完 */
export function isEffectivelyCompleted(draw: DrawRow, keywords: KeywordRow[]): boolean {
  return asBool(draw.completed) || allDrawn(keywords);
}

export async function createDraw(input: {
  keywords: string[] | string;
}): Promise<{ code: string; hostToken: string; size: number }> {
  const parsed = parseKeywordList(input.keywords);
  if (!parsed.ok) throw new Error(`keywords_${parsed.error}`);

  const id = randomId();
  const code = randomToken(8);
  const hostToken = randomToken(24);
  const size = parsed.items.length;

  await withTransaction(async (query) => {
    await query(
      `insert into draws (id, code, size, host_token, completed)
       values ($1, $2, $3, $4, false)`,
      [id, code, size, hostToken],
    );
    for (let i = 0; i < parsed.items.length; i += 1) {
      const item = parsed.items[i]!;
      await query(
        `insert into draw_keywords (draw_id, keyword_key, keyword_label, sort_order)
         values ($1, $2, $3, $4)`,
        [id, item.key, item.label, i],
      );
    }
  });

  return { code, hostToken, size };
}

export async function getDrawByCode(code: string): Promise<DrawRow | null> {
  const rows = await sql<DrawRow>("select * from draws where code = $1 limit 1", [code]);
  const row = rows[0];
  if (!row) return null;
  return { ...row, completed: asBool(row.completed) };
}

export async function listKeywords(drawId: string): Promise<KeywordRow[]> {
  return sql<KeywordRow>(
    "select * from draw_keywords where draw_id = $1 order by sort_order asc, keyword_label asc",
    [drawId],
  );
}

export function isHostForDraw(draw: DrawRow, hostToken: string | null | undefined): boolean {
  return !!hostToken && hostToken === draw.host_token;
}

/** 公开进度：永不返回他人结果榜 */
export async function buildPublicView(draw: DrawRow) {
  const keywords = await listKeywords(draw.id);
  const drawnCount = keywords.filter((k) => k.number != null).length;
  const completed = isEffectivelyCompleted(draw, keywords);
  return {
    code: draw.code,
    size: draw.size,
    drawnCount,
    remaining: draw.size - drawnCount,
    complete: completed,
    completed,
  };
}

export async function buildManageView(draw: DrawRow) {
  const keywords = await listKeywords(draw.id);
  const statuses = keywords.map(mapKeyword);
  const drawn = statuses.filter((k) => k.drawn).sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
  const pending = statuses.filter((k) => !k.drawn);
  const completed = isEffectivelyCompleted(draw, keywords);

  return {
    code: draw.code,
    size: draw.size,
    drawnCount: drawn.length,
    remaining: pending.length,
    complete: completed,
    completed,
    markedCompleted: asBool(draw.completed),
    keywords: statuses,
    drawn,
    pending,
    board: drawn,
    keywordListText: keywords.map((k) => k.keyword_label).join("\n"),
  };
}

function boardFromKeywords(keywords: KeywordRow[]) {
  return keywords
    .filter((k) => k.number != null)
    .map(mapKeyword)
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
}

/**
 * 校验预设关键字后进入。
 * 未完成：只返回自己的号码（若有）+ 进度，board 为空。
 * 已完成：返回完整结果榜。
 */
export async function enterWithKeyword(code: string, keywordRaw: string) {
  if (!isValidKeyword(keywordRaw)) throw new Error("invalid_keyword");
  const draw = await getDrawByCode(code);
  if (!draw) throw new Error("not_found");

  const key = normalizeKeyword(keywordRaw);
  const keywords = await listKeywords(draw.id);
  const row = keywords.find((k) => k.keyword_key === key);
  if (!row) throw new Error("keyword_not_found");

  const drawnCount = keywords.filter((k) => k.number != null).length;
  const completed = isEffectivelyCompleted(draw, keywords);

  return {
    keyword: row.keyword_label,
    number: row.number,
    drawn: row.number != null,
    drawnAt: toIso(row.drawn_at),
    size: draw.size,
    drawnCount,
    remaining: draw.size - drawnCount,
    completed,
    complete: completed,
    // 未完成绝不返回他人结果
    board: completed ? boardFromKeywords(keywords) : [],
    canClaim: !completed && row.number == null,
  };
}

export async function claimNumber(code: string, keywordRaw: string) {
  if (!isValidKeyword(keywordRaw)) throw new Error("invalid_keyword");
  const key = normalizeKeyword(keywordRaw);

  return withTransaction(async (query) => {
    const draws = await query<DrawRow>("select * from draws where code = $1 for update", [code]);
    const draw = draws[0];
    if (!draw) throw new Error("not_found");

    const keywords = await query<KeywordRow>(
      "select * from draw_keywords where draw_id = $1 order by sort_order asc",
      [draw.id],
    );

    // 已完成（手动或全部抽完）禁止新抽取
    if (isEffectivelyCompleted({ ...draw, completed: asBool(draw.completed) }, keywords)) {
      const mine = keywords.find((k) => k.keyword_key === key);
      if (!mine) throw new Error("keyword_not_found");
      if (mine.number != null) {
        return {
          number: mine.number,
          keyword: mine.keyword_label,
          created: false,
          completed: true,
          board: boardFromKeywords(keywords),
        };
      }
      throw new Error("completed");
    }

    const row = keywords.find((k) => k.keyword_key === key);
    if (!row) throw new Error("keyword_not_found");
    if (row.number != null) {
      return {
        number: row.number,
        keyword: row.keyword_label,
        created: false,
        completed: false,
        board: [],
      };
    }

    const used = new Set(
      keywords.filter((k) => k.number != null).map((k) => Number(k.number)),
    );
    const available: number[] = [];
    for (let n = 1; n <= draw.size; n += 1) {
      if (!used.has(n)) available.push(n);
    }
    if (available.length === 0) throw new Error("draws_full");

    const pick = available[randomInt(available.length)]!;
    await query(
      `update draw_keywords
       set number = $1, drawn_at = now()
       where draw_id = $2 and keyword_key = $3 and number is null`,
      [pick, draw.id, key],
    );

    const refreshed = await query<KeywordRow>(
      "select * from draw_keywords where draw_id = $1 order by sort_order asc",
      [draw.id],
    );
    const mine = refreshed.find((k) => k.keyword_key === key);
    if (!mine?.number) throw new Error("claim_conflict");

    const completedNow = allDrawn(refreshed);
    if (completedNow) {
      await query("update draws set completed = true where id = $1", [draw.id]);
    }

    return {
      number: mine.number,
      keyword: mine.keyword_label,
      created: true,
      completed: completedNow,
      // 仅在完成后返回完整榜
      board: completedNow ? boardFromKeywords(refreshed) : [],
    };
  });
}

export async function resetKeyword(code: string, hostToken: string, keywordRaw: string) {
  const draw = await requireHost(code, hostToken);
  if (asBool(draw.completed)) throw new Error("completed");
  if (!isValidKeyword(keywordRaw)) throw new Error("invalid_keyword");
  const key = normalizeKeyword(keywordRaw);

  const rows = await sql<KeywordRow>(
    "select * from draw_keywords where draw_id = $1 and keyword_key = $2 limit 1",
    [draw.id, key],
  );
  if (!rows[0]) throw new Error("keyword_not_found");

  await sql(
    `update draw_keywords
     set number = null, drawn_at = null
     where draw_id = $1 and keyword_key = $2`,
    [draw.id, key],
  );

  const fresh = await getDrawByCode(code);
  return buildManageView(fresh!);
}

/** 发起人标记完成：之后禁止新抽，参与者可见完整榜 */
export async function markCompleted(code: string, hostToken: string) {
  await requireHost(code, hostToken);
  await sql("update draws set completed = true where code = $1", [code]);
  const fresh = await getDrawByCode(code);
  return buildManageView(fresh!);
}

export async function deleteDraw(code: string, hostToken: string) {
  const draw = await requireHost(code, hostToken);
  await withTransaction(async (query) => {
    await query("delete from draw_keywords where draw_id = $1", [draw.id]);
    await query("delete from draws where id = $1", [draw.id]);
  });
  return { deleted: true as const };
}

async function requireHost(code: string, hostToken: string): Promise<DrawRow> {
  const draw = await getDrawByCode(code);
  if (!draw) throw new Error("not_found");
  if (!isHostForDraw(draw, hostToken)) throw new Error("forbidden");
  return draw;
}
