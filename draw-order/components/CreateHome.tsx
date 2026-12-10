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
};

export default function CreateHome() {
  const [text, setText] = useState("张三\n李四\n王五\n赵六");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [createdList, setCreatedList] = useState("");
  const [toast, setToast] = useState<string | null>(null);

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
          keywords_too_many: "最多 200 个关键字",
          keywords_duplicate: "存在重复关键字（忽略大小写）",
          keywords_invalid: "存在无效关键字",
        };
        showToast(map[json.error || ""] || "创建失败");
        return;
      }
      setCreated(json);
      setCreatedList(
        text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .join("\n"),
      );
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
    const content = `汇报抽签（共 ${created.size} 人）\n请打开链接，输入你的关键字后抽取号码：\n${url}`;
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
    const manageUrl = absolute(created.managePath);
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="lead">抽签已创建。请保存管理链接，并把抽签链接与关键字线下发给参与者。</p>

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
          <div className="panel-title">关键字清单（线下分发）</div>
          <p className="mono-box pre">{createdList}</p>
          <button type="button" className="secondary full" onClick={() => copy(createdList, "已复制关键字清单")}>
            复制关键字清单
          </button>
        </section>

        <section className="panel">
          <div className="panel-title">管理链接（勿发群）</div>
          <p className="hint">含管理令牌，可查看进度、重置、完成/删除。请自行保存。</p>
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
      <p className="lead">填入参与关键字（一行一个），创建后把抽签链接和关键字线下发给成员。</p>

      <section className="panel">
        <label className="field-label" htmlFor="keywords">
          关键字名单（一行一个）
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
          当前 {previewCount} 个 · 自动去空行、去首尾空格，并按忽略大小写去重。号码数 N = 关键字数。
        </p>
        <p className="hint">
          进行中参与者只能看到自己的号码与进度；全部抽完或你点击「完成抽签」后，大家才能看到完整结果榜。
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
