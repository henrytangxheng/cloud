"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Toast } from "./ui";

type Created = {
  code: string;
  size: number;
  path: string;
  managePath: string;
  hostToken: string;
  distributionText: string;
};

export default function CreateHome() {
  const [text, setText] = useState("张三\n李四\n王五\n赵六");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showToken, setShowToken] = useState(true);

  const previewCount = useMemo(() => {
    return text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean).length;
  }, [text]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  async function onCreate() {
    setBusy(true);
    try {
      const res = await fetch("/api/draws", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ keywords: text }),
      });
      const json = (await res.json()) as Created & { error?: string };
      if (!res.ok) {
        const map: Record<string, string> = {
          keywords_empty: "请填写关键字",
          keywords_too_few: "至少 2 个关键字",
          keywords_too_many: "最多 60 个关键字",
          keywords_duplicate: "存在重复关键字（忽略大小写）",
          keywords_invalid: "存在无效关键字",
          create_quota: "创建过于频繁，请稍后再试",
        };
        showToast(map[json.error || ""] || "创建失败");
        return;
      }
      setCreated(json);
      setShowToken(true);
      try {
        sessionStorage.setItem(`draw_host_${json.code}`, json.hostToken);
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

  async function copy(value: string, okMsg: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(okMsg);
    } catch {
      showToast("复制失败，请手动长按复制");
    }
  }

  async function shareLink() {
    if (!created) return;
    const url = absolute(created.path);
    const content = `汇报抽签（共 ${created.size} 人）\n打开链接，输入你的抽签口令抽取号码：\n${url}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "汇报抽签", text: content, url });
        return;
      } catch {
        /* fall through */
      }
    }
    await copy(content, "已复制分享文案");
  }

  if (created) {
    const shareUrl = absolute(created.path);
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="lead">
          抽签已创建。请保存管理令牌与分发清单；抽签链接发给参与者，口令请私下发给对应的人。
        </p>

        <section className="panel">
          <div className="panel-title">抽签链接（给参与者）</div>
          <p className="mono-box">{shareUrl}</p>
          <div className="secondary-row">
            <button type="button" className="secondary" onClick={() => copy(shareUrl, "已复制抽签链接")}>
              复制链接
            </button>
            <button type="button" className="secondary" onClick={shareLink}>
              分享
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-title">分发清单（姓名 + 抽签口令）</div>
          <p className="hint">每人只发自己的口令，勿把整份清单发到群里。</p>
          <p className="mono-box pre">{created.distributionText}</p>
          <button
            type="button"
            className="secondary full"
            onClick={() => copy(created.distributionText, "已复制分发清单")}
          >
            复制分发清单
          </button>
        </section>

        <section className="panel">
          <div className="panel-title">管理令牌（仅展示一次，勿发群）</div>
          <p className="hint">已写入本机管理 Cookie。请立即复制保存；管理页不使用带令牌的 URL。</p>
          {showToken ? (
            <p className="mono-box">{created.hostToken}</p>
          ) : (
            <p className="hint">已隐藏。若未复制，请重新创建一场。</p>
          )}
          <div className="secondary-row">
            <button
              type="button"
              className="secondary"
              onClick={() => copy(created.hostToken, "已复制管理令牌")}
            >
              复制令牌
            </button>
            <button type="button" className="secondary" onClick={() => setShowToken(false)}>
              隐藏令牌
            </button>
          </div>
          <Link className="secondary linkish full" href={created.managePath} style={{ marginTop: 10 }}>
            打开管理页
          </Link>
        </section>

        <div className="cta-wrap">
          <Link className="cta linkish" href={created.path}>
            预览抽签页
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
      <p className="lead">填入参与人姓名（一行一个）。创建后系统会生成每人的抽签口令，请私下分发。</p>

      <section className="panel">
        <label className="field-label" htmlFor="keywords">
          参与人名单（一行一个）
        </label>
        <textarea
          id="keywords"
          className="field area"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"张三\n李四\n王五"}
        />
        <p className="hint">
          当前 {previewCount} 个（2–60）。去空行、去首尾空格，忽略大小写去重。号码数 N = 人数。
        </p>
      </section>

      <div className="cta-wrap">
        <button type="button" className="cta" disabled={busy || previewCount < 2} onClick={onCreate}>
          {busy ? "创建中…" : "创建抽签"}
        </button>
      </div>
      <Toast message={toast} />
    </main>
  );
}
