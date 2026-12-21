import { createHash, randomInt } from "node:crypto";
import { sql, withTransaction } from "./db";
import { randomId, randomToken } from "./ids";
import { parseKeywordList } from "./keyword";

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
  access_key: string;
  claim_binding: string | null;
};

export type KeywordStatus = {
  keyword: string;
  key: string;
  accessKey: string;
  number: number | null;
  drawnAt: string | null;
  drawn: boolean;
};

export const LIMITS = {
  minKeywords: 2,
  maxKeywords: 60,
  createPerHour: 20,
  failWindowMs: 15 * 60 * 1000,
  maxFails: 5,
  lockMs: 45 * 60 * 1000,
  bindingTtlMs: 30 * 24 * 60 * 60 * 1000,
};

function toIso(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === 1;
}

function mapKeyword(row: KeywordRow, includeAccessKey: boolean): KeywordStatus {
  return {
    keyword: row.keyword_label,
    key: row.keyword_key,
    accessKey: includeAccessKey ? row.access_key : "",
    number: row.number,
    drawnAt: toIso(row.drawn_at),
    drawn: row.number != null,
  };
}

function allDrawn(keywords: KeywordRow[]): boolean {
  return keywords.length > 0 && keywords.every((k) => k.number != null);
}

export function isEffectivelyCompleted(draw: DrawRow, keywords: KeywordRow[]): boolean {
  return asBool(draw.completed) || allDrawn(keywords);
}

function hashBinding(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export async function createDraw(input: {
  keywords: string[] | string;
}): Promise<{
  code: string;
  hostToken: string;
  size: number;
  distribution: Array<{ label: string; accessKey: string }>;
}> {
  const parsed = parseKeywordList(input.keywords);
  if (!parsed.ok) throw new Error(`keywords_${parsed.error}`);
  if (parsed.items.length > LIMITS.maxKeywords) throw new Error("keywords_too_many");

  const id = randomId();
  const code = randomToken(8);
  const hostToken = randomToken(24);
  const size = parsed.items.length;
  const distribution: Array<{ label: string; accessKey: string }> = [];

  await withTransaction(async (query) => {
    await query(
      `insert into draws (id, code, size, host_token, completed)
       values ($1, $2, $3, $4, false)`,
      [id, code, size, hostToken],
    );
    for (let i = 0; i < parsed.items.length; i += 1) {
      const item = parsed.items[i]!;
      const accessKey = randomToken(10);
      distribution.push({ label: item.label, accessKey });
      await query(
        `insert into draw_keywords
           (draw_id, keyword_key, keyword_label, sort_order, access_key, claim_binding)
         values ($1, $2, $3, $4, $5, null)`,
        [id, item.key, item.label, i, accessKey],
      );
    }
  });

  return { code, hostToken, size, distribution };
}

export async function getDrawByCode(code: string): Promise<DrawRow | null> {
  if (!/^[A-Za-z0-9]{6,16}$/.test(code)) return null;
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

/** 公开进度：永不返回结果榜或口令 */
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
  const statuses = keywords.map((k) => mapKeyword(k, true));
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
    keywordListText: keywords.map((k) => `${k.keyword_label}\t${k.access_key}`).join("\n"),
    distributionText: keywords
      .map((k) => `${k.keyword_label} 抽签口令：${k.access_key}`)
      .join("\n"),
  };
}

function boardFromKeywords(keywords: KeywordRow[]) {
  return keywords
    .filter((k) => k.number != null)
    .map((k) => mapKeyword(k, false))
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));
}

function findByAccessKey(keywords: KeywordRow[], accessKeyRaw: string): KeywordRow | undefined {
  const key = accessKeyRaw.trim();
  if (!key || key.length > 40) return undefined;
  return keywords.find((k) => k.access_key === key);
}

/**
 * 用抽签口令进入并绑定会话。
 * 进行中：只返回本人号码（若已抽），绝不返回他人结果。
 * 已完成：本人绑定后可看完整榜。
 */
export async function enterWithAccessKey(
  code: string,
  accessKeyRaw: string,
  existingBinding: { accessKey: string; keywordKey: string } | null,
) {
  const draw = await getDrawByCode(code);
  if (!draw) throw new Error("not_found");

  const accessKey = accessKeyRaw.trim();
  if (!accessKey) throw new Error("invalid_keyword");

  const keywords = await listKeywords(draw.id);
  const row = findByAccessKey(keywords, accessKey);
  if (!row) throw new Error("keyword_not_found");

  const drawnCount = keywords.filter((k) => k.number != null).length;
  const completed = isEffectivelyCompleted(draw, keywords);

  const bindingMatches =
    !!existingBinding &&
    existingBinding.accessKey === row.access_key &&
    existingBinding.keywordKey === row.keyword_key;

  // 进行中：号码仅对已绑定会话可见；未抽完绝不返回 board
  const reservedElsewhere =
    !completed && !!row.claim_binding && !bindingMatches;

  const canSeeOwnNumber = completed
    ? true
    : bindingMatches && row.number != null;

  return {
    label: row.keyword_label,
    accessKey: row.access_key,
    keywordKey: row.keyword_key,
    number: canSeeOwnNumber ? row.number : null,
    drawn: row.number != null,
    boundElsewhere: reservedElsewhere && row.number != null,
    reservedElsewhere: reservedElsewhere && row.number == null,
    size: draw.size,
    drawnCount,
    remaining: draw.size - drawnCount,
    completed,
    complete: completed,
    board: completed ? boardFromKeywords(keywords) : [],
    canClaim: !completed && row.number == null && (!row.claim_binding || bindingMatches),
  };
}

/** 进入时预占口令：绑定到当前会话，防止他人再用同一口令代抽 */
export async function reserveAccessKey(
  code: string,
  accessKeyRaw: string,
  binding: { accessKey: string; keywordKey: string; bindingId: string },
): Promise<void> {
  const accessKey = accessKeyRaw.trim();
  if (!accessKey) throw new Error("invalid_keyword");
  if (binding.accessKey !== accessKey) throw new Error("binding_mismatch");

  await withTransaction(async (query) => {
    const draws = await query<DrawRow>("select * from draws where code = $1 for update", [code]);
    const draw = draws[0];
    if (!draw) throw new Error("not_found");
    if (asBool(draw.completed)) return;

    const rows = await query<KeywordRow>(
      "select * from draw_keywords where draw_id = $1 and access_key = $2 limit 1",
      [draw.id, accessKey],
    );
    const row = rows[0];
    if (!row) throw new Error("keyword_not_found");
    if (row.keyword_key !== binding.keywordKey) throw new Error("binding_mismatch");

    const bindingHash = hashBinding(binding.bindingId);
    if (row.claim_binding && row.claim_binding !== bindingHash) {
      if (row.number != null) throw new Error("bound_elsewhere");
      throw new Error("reserved_elsewhere");
    }
    if (!row.claim_binding) {
      await query(
        `update draw_keywords
         set claim_binding = $1
         where draw_id = $2 and access_key = $3 and claim_binding is null`,
        [bindingHash, draw.id, accessKey],
      );
    }
  });
}

export async function claimNumber(
  code: string,
  accessKeyRaw: string,
  binding: { accessKey: string; keywordKey: string; bindingId: string },
) {
  const accessKey = accessKeyRaw.trim();
  if (!accessKey) throw new Error("invalid_keyword");
  if (binding.accessKey !== accessKey) throw new Error("binding_mismatch");

  return withTransaction(async (query) => {
    const draws = await query<DrawRow>("select * from draws where code = $1 for update", [code]);
    const draw = draws[0];
    if (!draw) throw new Error("not_found");

    const keywords = await query<KeywordRow>(
      "select * from draw_keywords where draw_id = $1 order by sort_order asc",
      [draw.id],
    );

    const completed = isEffectivelyCompleted(
      { ...draw, completed: asBool(draw.completed) },
      keywords,
    );
    const row = findByAccessKey(keywords, accessKey);
    if (!row) throw new Error("keyword_not_found");
    if (row.keyword_key !== binding.keywordKey) throw new Error("binding_mismatch");

    if (completed) {
      if (row.number != null) {
        return {
          number: row.number,
          label: row.keyword_label,
          created: false,
          completed: true,
          board: boardFromKeywords(keywords),
        };
      }
      throw new Error("completed");
    }

    if (row.number != null) {
      // 已抽：仅原绑定会话可查看号码
      if (row.claim_binding && row.claim_binding !== hashBinding(binding.bindingId)) {
        throw new Error("bound_elsewhere");
      }
      return {
        number: row.number,
        label: row.keyword_label,
        created: false,
        completed: false,
        board: [],
      };
    }

    if (row.claim_binding && row.claim_binding !== hashBinding(binding.bindingId)) {
      throw new Error("bound_elsewhere");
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
    const bindingHash = hashBinding(binding.bindingId);

    await query(
      `update draw_keywords
       set number = $1, drawn_at = now(), claim_binding = $2
       where draw_id = $3 and access_key = $4 and number is null`,
      [pick, bindingHash, draw.id, accessKey],
    );

    const refreshed = await query<KeywordRow>(
      "select * from draw_keywords where draw_id = $1 order by sort_order asc",
      [draw.id],
    );
    const mine = refreshed.find((k) => k.access_key === accessKey);
    if (!mine?.number) throw new Error("claim_conflict");

    const completedNow = allDrawn(refreshed);
    if (completedNow) {
      await query("update draws set completed = true where id = $1", [draw.id]);
    }

    return {
      number: mine.number,
      label: mine.keyword_label,
      created: true,
      completed: completedNow,
      board: completedNow ? boardFromKeywords(refreshed) : [],
    };
  });
}

export async function resetKeyword(code: string, hostToken: string, keywordOrAccess: string) {
  const draw = await requireHost(code, hostToken);
  if (asBool(draw.completed)) throw new Error("completed");
  const raw = keywordOrAccess.trim();
  if (!raw) throw new Error("invalid_keyword");

  const keywords = await listKeywords(draw.id);
  const row =
    keywords.find((k) => k.access_key === raw) ||
    keywords.find((k) => k.keyword_label === raw) ||
    keywords.find((k) => k.keyword_key === raw.toLowerCase());
  if (!row) throw new Error("keyword_not_found");

  await sql(
    `update draw_keywords
     set number = null, drawn_at = null, claim_binding = null
     where draw_id = $1 and keyword_key = $2`,
    [draw.id, row.keyword_key],
  );

  const fresh = await getDrawByCode(code);
  return buildManageView(fresh!);
}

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

export { hashBinding };
