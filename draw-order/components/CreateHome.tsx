"use client";

import Link from "next/link";
import { useState } from "react";
import { Toast } from "./ui";

type Created = {
  code: string;
  size: number;
  path: string;
  managePath: string;
  hostToken: string;
};

export default function CreateHome() {
  const [size, setSize] = useState(8);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  async function onCreate() {
    if (!Number.isInteger(size) || size < 2 || size > 200) {
      showToast("人数需在 2–200 之间");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/draws", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ size }),
      });
      const json = (await res.json()) as Created & { error?: string };
      if (!res.ok) {
        showToast(json.error === "invalid_size" ? "人数无效" : "创建失败");
        return;
      }
      setCreated(json);
      try {
        localStorage.setItem(`draw_host_${json.code}`, json.hostToken);
      } catch {
        /* ignore */
      }
    } catch {
      showToast("网络异常");
    } finally {
      setBusy(false);
    }
  }

  function absolute(path: string) {
    return `${window.location.origin}${path}`;
  }

  async function copy(text: string, okMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
    } catch {
      showToast("复制失败，请手动长按复制");
    }
  }

  async function shareLink() {
    if (!created) return;
    const url = absolute(created.path);
    const text = `汇报抽签（共 ${created.size} 人）\n打开链接，输入姓名/工号后抽取号码：\n${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "汇报抽签", text, url });
        return;
      } catch {
        /* fall through */
      }
    }
    await copy(text, "已复制分享文案");
  }

  if (created) {
    const shareUrl = typeof window !== "undefined" ? absolute(created.path) : created.path;
    const manageUrl = typeof window !== "undefined" ? absolute(created.managePath) : created.managePath;
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="lead">抽签已创建。把链接发到群里，成员输入关键字后即可抽号。</p>

        <section className="panel">
          <div className="panel-title">群分享链接</div>
          <p className="mono-box">{shareUrl}</p>
          <div className="secondary-row">
            <button type="button" className="secondary" onClick={() => copy(shareUrl, "已复制分享链接")}>
              复制链接
            </button>
            <button type="button" className="secondary" onClick={shareLink}>
              分享到微信
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-title">发起人管理链接（勿发群）</div>
          <p className="hint">含管理令牌，可查看完整结果榜。请自行保存。</p>
          <p className="mono-box">{manageUrl}</p>
          <div className="secondary-row">
            <button type="button" className="secondary" onClick={() => copy(manageUrl, "已复制管理链接")}>
              复制管理链接
            </button>
            <Link className="secondary linkish" href={created.managePath}>
              打开管理页
            </Link>
          </div>
        </section>

        <div className="cta-wrap">
          <Link className="cta linkish" href={created.path}>
            进入抽签页
          </Link>
          <button type="button" className="ghost-btn block" onClick={() => setCreated(null)}>
            再创建一场
          </button>
        </div>
        <Toast message={toast} />
      </main>
    );
  }

  return (
    <main className="app-shell">
      <h1 className="brand">抽签汇报</h1>
      <p className="lead">设置参与人数，一键创建抽签，把链接发到微信群即可。</p>

      <section className="panel">
        <label className="field-label" htmlFor="size">
          参与抽签人数 N
        </label>
        <input
          id="size"
          className="field"
          type="number"
          min={2}
          max={200}
          value={size}
          onChange={(e) => setSize(Number(e.target.value))}
        />
        <p className="hint">建议 2–200。每位成员用姓名/工号作为关键字抽取唯一号码。</p>
      </section>

      <div className="cta-wrap">
        <button type="button" className="cta" disabled={busy} onClick={onCreate}>
          {busy ? "创建中…" : "创建抽签"}
        </button>
      </div>
      <Toast message={toast} />
    </main>
  );
}
