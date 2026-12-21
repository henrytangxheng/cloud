/** 状态变更接口：拒绝明显跨站请求（有 Sec-Fetch-Site 时） */
export function assertSameSiteMutation(request: Request): void {
  const site = request.headers.get("sec-fetch-site");
  if (!site) return;
  if (site === "cross-site") {
    throw new Error("csrf_rejected");
  }
}
