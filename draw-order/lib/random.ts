/** 使用 Web Crypto 的公平 Fisher–Yates 洗牌 */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  if (arr.length <= 1) return arr;

  const randomValues = new Uint32Array(arr.length);
  crypto.getRandomValues(randomValues);

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = randomValues[i]! % (i + 1);
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}
