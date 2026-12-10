"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AvatarMark, Toast } from "./ui";

type BoardItem = {
  keyword: string;
  number: number | null;
};

type PublicView = {
  code: string;
  size: number;
  drawnCount: number;
  remaining: number;
  completed: boolean;
};

type Phase = "gate" | "ready" | "done";

export default function DrawRoom({ code }: { code: string }) {
  const [summary, setSummary] = useState<PublicView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [keywordInput, setKeywordInput] = useState("");
  const [keywordError, setKeywordError] = useState<string | null>(null);
  const [activeKeyword, setActiveKeyword] = useState<string | null>(null);
  const [myNumber, setMyNumber] = useState<number | null>(null);
  const [board, setBoard] = useState<BoardItem[]>([]);
  const [completed, setCompleted] = useState(false);
  const [phase, setPhase] = useState<Phase>("gate");
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  async function refresh() {
    const res = await fetch(`/api/draws/${encodeURIComponent(code)}`, { cache: "no-store" });
    if (!res.ok) {
      setError(res.status === 404 ? "抽签不存在或链接无效" : "加载失败");
      return null;
    }
    const json = (await res.json()) as PublicView;
    setSummary(json);
    setCompleted(!!json.completed);
    setError(null);
    return json;
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  function validateLocal(raw: string): string | null {
    if (!raw.trim()) return "请输入发起人发给你的关键字";
    if (raw.trim().length > 40) return "关键字最长 40 字";
    return null;
  }

  async function enterWithKeyword() {
    const err = validateLocal(keywordInput);
    setKeywordError(err);
    if (err) return;

    setBusy(true);
    try {
      const res = await fetch(`/api/draws/${encodeURIComponent(code)}/enter`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ keyword: keywordInput }),
      });
      const json = (await res.json()) as {
        error?: string;
        keyword?: string;
        number?: number | null;
        drawn?: boolean;
        completed?: boolean;
        board?: BoardItem[];
        canClaim?: boolean;
      };
      if (!res.ok) {
        const map: Record<string, string> = {
          invalid_keyword: "请输入有效关键字",
          keyword_not_found: "关键字不在本场预设名单中",
          not_found: "抽签不存在",
        };
        setKeywordError(map[json.error || ""] || "进入失败");
        return;
      }

      setActiveKeyword(json.keyword || keywordInput.trim());
      setCompleted(!!json.completed);
      setBoard(json.completed ? json.board || [] : []);
      await refresh();

      if (json.drawn && json.number != null) {
        setMyNumber(json.number);
        setPhase("done");
      } else if (json.completed) {
        setMyNumber(null);
        setPhase("done");
        showToast("本场已结束，未能抽号");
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
    if (!activeKeyword?.trim()) {
      setPhase("gate");
      setKeywordError("请先输入关键字");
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
        completed?: boolean;
        board?: BoardItem[];
      };
      if (!res.ok) {
        const map: Record<string, string> = {
          invalid_keyword: "请输入有效关键字",
          keyword_not_found: "关键字不在本场预设名单中",
          completed: "本场已完成，不能再抽",
          draws_full: "名额已抽完",
        };
        showToast(map[json.error || ""] || "抽签失败");
        if (json.error === "invalid_keyword" || json.error === "keyword_not_found") {
          setPhase("gate");
          setKeywordError(map[json.error]);
        }
        await refresh();
        return;
      }
      setMyNumber(json.number ?? null);
      if (json.keyword) setActiveKeyword(json.keyword);
      setCompleted(!!json.completed);
      setBoard(json.completed ? json.board || [] : []);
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
        已抽 {summary.drawnCount} / 共 {summary.size}
        {completed || summary.completed ? " · 已完成" : ""}
      </p>

      {(completed || summary.completed) && <div className="banner">本场抽签已完成，完整结果榜已揭晓。</div>}

      {phase === "gate" && (
        <section className="panel">
          <label className="field-label" htmlFor="keyword">
            输入你的关键字
          </label>
          <input
            id="keyword"
            className="field"
            type="text"
            autoComplete="off"
            placeholder="发起人发给你的姓名/工号"
            value={keywordInput}
            maxLength={40}
            onChange={(e) => {
              setKeywordInput(e.target.value);
              if (keywordError) setKeywordError(validateLocal(e.target.value));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void enterWithKeyword();
              }
            }}
          />
          {keywordError && <p className="field-error">{keywordError}</p>}
          <p className="hint">必须使用发起人预设名单中的关键字；空关键字无法进入。</p>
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

      {phase === "ready" && activeKeyword && (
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
              disabled={busy || completed || summary.completed}
              onClick={claim}
            >
              {shuffling ? "抽签中…" : "一键抽签"}
            </button>
          </div>
        </section>
      )}

      {phase === "done" && myNumber != null && (
        <section className="panel result">
          <div className="panel-title">你的号码</div>
          <div className="big-number">{myNumber}</div>
          <p className="hint">关键字「{activeKeyword}」· 已锁定，不能重抽</p>
        </section>
      )}

      {phase !== "gate" && (completed || summary.completed) && board.length > 0 && (
        <section className="panel">
          <div className="panel-title">完整结果榜</div>
          <div className="rank-list">
            {board.map((e) => (
              <div key={`${e.number}-${e.keyword}`} className="rank-item">
                <div className="rank-no">{e.number}</div>
                <AvatarMark label={e.keyword} />
                <div className="member-name">{e.keyword}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {phase !== "gate" && !(completed || summary.completed) && (
        <section className="panel">
          <div className="panel-title">进度</div>
          <p className="hint">抽签进行中，暂不公开他人结果。全部抽完或发起人完成后，结果榜才会揭晓。</p>
          <button type="button" className="ghost-btn" onClick={() => void refresh()}>
            刷新进度
          </button>
        </section>
      )}

      <Toast message={toast} />
    </main>
  );
}
