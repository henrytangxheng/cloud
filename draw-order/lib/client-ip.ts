/**
 * 仅使用平台边缘写入的可信客户端 IP，不信任浏览器可伪造的转发头。
 * Grok Build / 常见托管会设置 x-real-ip；缺失时合并为 unknown 桶限速。
 */
export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);

  // 仅当平台提供且单一值时接受；多跳 XFF 易被客户端污染，故不用作限速键。
  const forwarded = request.headers.get("x-forwarded-for")?.trim();
  if (forwarded && !forwarded.includes(",")) {
    return forwarded.slice(0, 64);
  }

  return "unknown";
}
