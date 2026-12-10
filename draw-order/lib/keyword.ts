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
