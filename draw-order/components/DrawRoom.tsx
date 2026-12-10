"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AvatarMark, Toast } from "./ui";

type Entry = { keyword: string; number: number; drawnAt: string };
type DrawSummary = {
  code: string;
  size: number;
  remaining: number;
  complete: boolean;
  isHost: boolean;
  entries: Entry[];
};

type Phase = "gate" | "ready" | "done";

export default function DrawRoom({
  code,
  hostToken,
  manageMode = false,
}: {
  code: string;
  hostToken?: string | null;
  manageMode?: boolean;
}) {
  const [summary, setSummary] = useState<DrawSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [keywordInput, setKeywordInput] = useState("");
  const [keywordError, setKeywordError] = useState<string | null>(null);
  const [activeKeyword, setActiveKeyword] = useState<string | null>(null);
  const [myNumber, setMyNumber] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>(manageMode ? "done" : "gate");
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const query = useMemo(() => {
    const t = hostToken?.trim();
    return t ? `?t=${encodeURIComponent(t)}` : "";
  }, [hostToken]);

  async function refresh() {
    const res = await fetch(`/api/draws/${encodeURIComponent(code)}${query}`, {
      cache: "no-store",
    });
    if (!res.ok) {
      setError(res.status === 404 ? "抽签不存在或链接无效" : "加载失败");
      return null;
    }
    const json = (await res.json()) as DrawSummary;
    setSummary(json);
    setError(null);
    return json;
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const json = await refresh();
        if (cancelled || !json) return;
        if (manageMode) setPhase("done");
      } catch {
        if (!cancelled) setError("加载失败");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, query, manageMode]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  function validateKeyword(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return "请输入关键字（如姓名或工号）";
    if (trimmed.length > 40) return "关键字最长 40 字";
    return null;
  }

  async function enterWithKeyword() {
    const err = validateKeyword(keywordInput);
    setKeywordError(err);
    if (err) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/draws/${encodeURIComponent(code)}/lookup`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ keyword: keywordInput }),
      });
      const json = (await res.json()) as {
        error?: string;
        keyword?: string;
        entry?: Entry | null;
        remaining?: number;
        size?: number;
        complete?: boolean;
      };
      if (!res.ok) {
        setKeywordError(json.error === "invalid_keyword" ? "请输入有效关键字" : "进入失败");
        return;
      }

      const label = json.keyword || keywordInput.trim();
      setActiveKeyword(label);
      await refresh();

      if (json.entry) {
        setMyNumber(json.entry.number);
        setPhase("done");
      } else if (json.complete) {
        setMyNumber(null);
        setPhase("done");
        showToast("名额已抽完");
      } else {
        setMyNumber(null);
        setPhase("ready");
      }
    } catch {
      setKeywordError("网络异常");
    } finally {
      setBusy(false);
    }
  }

  async function claim() {
    if (!activeKeyword) {
      setPhase("gate");
      setKeywordError("请先输入关键字");
      return;
    }
    const err = validateKeyword(activeKeyword);
    if (err) {
      setPhase("gate");
      setKeywordError(err);
      return;
    }

    setShuffling(true);
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 450));
      const res = await fetch(`/api/draws/${encodeURIComponent(code)}/claim`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ keyword: activeKeyword }),
      });
      const json = (await res.json()) as {
        error?: string;
        number?: number;
        keyword?: string;
        created?: boolean;
      };
      if (!res.ok) {
        if (json.error === "invalid_keyword") {
          setPhase("gate");
          setKeywordError("请输入有效关键字");
        } else if (json.error === "draws_full") {
          showToast("名额已抽完");
          setPhase("done");
        } else {
          showToast("抽签失败");
        }
        await refresh();
        return;
      }
      setMyNumber(json.number ?? null);
      if (json.keyword) setActiveKeyword(json.keyword);
      setPhase("done");
      await refresh();
      showToast(json.created ? "抽签成功" : "你已抽过，显示原号码");
    } catch {
      showToast("网络异常");
    } finally {
      setBusy(false);
      setShuffling(false);
    }
  }

  if (error) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="error">{error}</p>
        <Link className="ghost-btn" href="/">
          返回首页
        </Link>
      </main>
    );
  }

  if (!summary) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="loading">加载抽签中…</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <h1 className="brand">抽签汇报</h1>
      <p className="lead">
        {manageMode
          ? "发起人管理视图：查看完整结果榜与剩余名额。"
          : `共 ${summary.size} 个号码 · 剩余 ${summary.remaining}`}
      </p>

      {summary.complete && <div className="banner">全部名额已抽完。</div>}

      {!manageMode && phase === "gate" && (
        <section className="panel">
          <label className="field-label" htmlFor="keyword">
            输入关键字后进入
          </label>
          <input
            id="keyword"
            className="field"
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="姓名 / 工号"
            value={keywordInput}
            maxLength={40}
            onChange={(e) => {
              setKeywordInput(e.target.value);
              if (keywordError) setKeywordError(validateKeyword(e.target.value));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void enterWithKeyword();
              }
            }}
          />
          {keywordError && <p className="field-error">{keywordError}</p>}
          <p className="hint">关键字不能为空。同一关键字（忽略大小写与首尾空格）只能抽一次。</p>
          <div className="cta-wrap in-panel">
            <button
              type="button"
              className="cta"
              disabled={busy || !keywordInput.trim()}
              onClick={enterWithKeyword}
            >
              {busy ? "校验中…" : "进入抽取"}
            </button>
          </div>
        </section>
      )}

      {!manageMode && phase === "ready" && activeKeyword && (
        <section className="panel highlight">
          <div className="panel-title">当前关键字</div>
          <p className="keyword-pill">{activeKeyword}</p>
          <button type="button" className="ghost-btn" onClick={() => setPhase("gate")}>
            更换关键字
          </button>
          <div className="cta-wrap in-panel">
            <button
              type="button"
              className={`cta ${shuffling ? "shuffling" : ""}`}
              disabled={busy || summary.complete}
              onClick={claim}
            >
              {shuffling ? "抽签中…" : summary.complete ? "名额已满" : "一键抽签"}
            </button>
          </div>
        </section>
      )}

      {!manageMode && phase === "done" && myNumber != null && (
        <section className="panel result">
          <div className="panel-title">你的号码</div>
          <div className="big-number">{myNumber}</div>
          <p className="hint">关键字「{activeKeyword}」· 已锁定，不能重抽</p>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">
            结果榜 · 已抽 {summary.entries.length}/{summary.size}
          </div>
          <button type="button" className="ghost-btn" onClick={() => void refresh()}>
            刷新
          </button>
        </div>
        {summary.entries.length === 0 ? (
          <p className="empty">还没有人抽签</p>
        ) : (
          <div className="rank-list">
            {summary.entries.map((e) => (
              <div key={`${e.number}-${e.keyword}`} className="rank-item">
                <div className="rank-no">{e.number}</div>
                <AvatarMark label={e.keyword} />
                <div>
                  <div className="member-name">{e.keyword}</div>
                  <div className="hint tight">号码 {e.number}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="footer-link">
        <Link href="/">创建新抽签</Link>
      </p>
      <Toast message={toast} />
    </main>
  );
}
