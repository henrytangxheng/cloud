export type WecomConfig = {
  corpId: string;
  agentId: string;
  secret: string;
  departmentId: string;
  appBaseUrl: string;
};

function trim(value: string | undefined): string {
  return value?.trim() ?? "";
}

/** 读取企业微信凭据；缺任一核心项则视为未配置（进入演示模式） */
export function getWecomConfig(): WecomConfig | null {
  const corpId = trim(process.env.WECOM_CORPID);
  const agentId = trim(process.env.WECOM_AGENTID);
  const secret = trim(process.env.WECOM_SECRET);
  if (!corpId || !agentId || !secret) return null;

  return {
    corpId,
    agentId,
    secret,
    departmentId: trim(process.env.WECOM_DEPARTMENT_ID) || "1",
    appBaseUrl: trim(process.env.APP_BASE_URL),
  };
}

export function isWecomConfigured(): boolean {
  return getWecomConfig() !== null;
}
