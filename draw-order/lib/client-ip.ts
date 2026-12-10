/**
 * 取平台代理写入的客户端 IP（优先 x-real-ip / 可信转发链最左侧）。
 * 托管环境由边缘写入这些头；浏览器无法伪造经平台剥离后的值。
 */
export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }

  const cf = request.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf.slice(0, 64);

  return "unknown";
}
