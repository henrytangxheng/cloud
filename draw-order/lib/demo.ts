import type { Participant } from "./types";

const AVATAR = (seed: string, hue: number) =>
  `https://api.dicebear.com/9.x/shapes/svg?seed=${encodeURIComponent(seed)}&backgroundColor=${hue.toString(16).padStart(6, "0")}`;

/** 演示模式示例人员（凭据未配置时使用） */
export const DEMO_MEMBERS: Participant[] = [
  { id: "demo-1", name: "陈思远", avatar: AVATAR("siyuan", 0x1f6f5f) },
  { id: "demo-2", name: "林婉清", avatar: AVATAR("wanqing", 0x2a6f7a) },
  { id: "demo-3", name: "周启明", avatar: AVATAR("qiming", 0x3d5a4c) },
  { id: "demo-4", name: "赵一楠", avatar: AVATAR("yinan", 0x6b4f3a) },
  { id: "demo-5", name: "吴晓舟", avatar: AVATAR("xiaozhou", 0x4a6fa5) },
  { id: "demo-6", name: "郑念慈", avatar: AVATAR("nianci", 0x8c5e3c) },
  { id: "demo-7", name: "孙博文", avatar: AVATAR("bowen", 0x2f4858) },
  { id: "demo-8", name: "钱雨桐", avatar: AVATAR("yutong", 0x557b83) },
];

export const DEMO_USER = {
  id: "demo-viewer",
  name: "演示访客",
  avatar: AVATAR("viewer", 0x0f4c5c),
};
