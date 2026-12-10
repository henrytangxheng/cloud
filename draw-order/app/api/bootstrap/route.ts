import { NextResponse } from "next/server";
import { DEMO_MEMBERS, DEMO_USER } from "@/lib/demo";
import { getWecomConfig } from "@/lib/config";
import { getSessionUser } from "@/lib/session";
import { listDepartmentMembers } from "@/lib/wecom";
import type { BootstrapResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = getWecomConfig();
  const headers = { "cache-control": "private, no-store" };

  if (!config) {
    const body: BootstrapResponse = {
      mode: "demo",
      configured: false,
      user: DEMO_USER,
      members: DEMO_MEMBERS,
      authUrl: null,
    };
    return NextResponse.json(body, { headers });
  }

  const user = await getSessionUser();
  let members: BootstrapResponse["members"] = [];
  try {
    members = await listDepartmentMembers(config);
  } catch {
    return NextResponse.json(
      {
        mode: "wecom",
        configured: true,
        user,
        members: [],
        authUrl: user ? null : "/api/auth/wecom",
        error: "members_unavailable",
      },
      { status: 200, headers },
    );
  }

  const body: BootstrapResponse = {
    mode: "wecom",
    configured: true,
    user,
    members,
    authUrl: user ? null : "/api/auth/wecom",
  };
  return NextResponse.json(body, { headers });
}
