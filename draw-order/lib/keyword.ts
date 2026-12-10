/** 归一化关键字：去首尾空白并忽略大小写 */
export function normalizeKeyword(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

export function displayKeyword(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function isValidKeyword(raw: string): boolean {
  const label = displayKeyword(raw);
  return label.length >= 1 && label.length <= 40;
}

export type ParsedKeywords =
  | { ok: true; items: Array<{ key: string; label: string }> }
  | { ok: false; error: "empty" | "too_few" | "too_many" | "duplicate" | "invalid" };

/** 解析发起人提交的关键字列表（一行一个） */
export function parseKeywordList(rawLines: string[] | string): ParsedKeywords {
  const lines = Array.isArray(rawLines)
    ? rawLines
    : String(rawLines)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

  if (lines.length === 0) return { ok: false, error: "empty" };

  const items: Array<{ key: string; label: string }> = [];
  const seen = new Set<string>();

  for (const line of lines) {
    if (!isValidKeyword(line)) return { ok: false, error: "invalid" };
    const key = normalizeKeyword(line);
    const label = displayKeyword(line);
    if (seen.has(key)) return { ok: false, error: "duplicate" };
    seen.add(key);
    items.push({ key, label });
  }

  if (items.length < 2) return { ok: false, error: "too_few" };
  if (items.length > 200) return { ok: false, error: "too_many" };
  return { ok: true, items };
}
