"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AvatarMark, Toast } from "./ui";

type BoardItem = { keyword: string; number: number | null };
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
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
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
    if (!raw.trim()) return "请输入发起人发给你的抽签口令";
    if (raw.trim().length > 40) return "口令过长";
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
        body: JSON.stringify({ accessKey: keywordInput }),
      });
      const json = (await res.json()) as {
        error?: string;
        label?: string;
        number?: number | null;
        drawn?: boolean;
        completed?: boolean;
        board?: BoardItem[];
        canClaim?: boolean;
        boundElsewhere?: boolean;
      };
      if (!res.ok) {
        const map: Record<string, string> = {
          invalid_keyword: "请输入有效抽签口令",
          keyword_not_found: "口令不正确或不在本场名单",
          rate_limited: "尝试过多，请稍后再试",
          not_found: "抽签不存在",
          reserved_elsewhere: "该口令已在其他设备占用",
          bound_elsewhere: "该口令已在其他设备抽取",
        };
        setKeywordError(map[json.error || ""] || "进入失败");
        return;
      }

      setActiveLabel(json.label || null);
      setCompleted(!!json.completed);
      setBoard(json.completed ? json.board || [] : []);
      await refresh();

      if (json.boundElsewhere) {
        setMyNumber(null);
        setPhase("done");
        showToast("该口令已在其他设备抽取，完成后可查看结果");
        return;
      }

      if (json.drawn && json.number != null) {
        setMyNumber(json.number);
        setPhase("done");
      } else if (json.completed) {
        setMyNumber(null);
        setPhase("done");
        showToast("本场已结束");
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
    setShuffling(true);
    setBusy(true);
    try {
      await new Promise((r) => setTimeout(r, 450));
      const res = await fetch(`/api/draws/${encodeURIComponent(code)}/claim`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accessKey: keywordInput.trim() }),
      });
      const json = (await res.json()) as {
        error?: string;
        number?: number;
        label?: string;
        created?: boolean;
        completed?: boolean;
        board?: BoardItem[];
      };
      if (!res.ok) {
        const map: Record<string, string> = {
          binding_required: "请先输入口令进入",
          binding_mismatch: "会话与口令不匹配，请重新进入",
          bound_elsewhere: "该口令已在其他设备抽取",
          completed: "本场已完成，不能再抽",
          rate_limited: "尝试过多，请稍后再试",
        };
        showToast(map[json.error || ""] || "抽签失败");
        if (json.error === "binding_required" || json.error === "binding_mismatch") {
          setPhase("gate");
        }
        await refresh();
        return;
      }
      setMyNumber(json.number ?? null);
      if (json.label) setActiveLabel(json.label);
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
            输入抽签口令
          </label>
          <input
            id="keyword"
            className="field"
            type="text"
            autoComplete="off"
            placeholder="发起人私下发给你的口令"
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
          <p className="hint">口令不能为空。错误尝试过多将被临时锁定。</p>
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

      {phase === "ready" && (
        <section className="panel highlight">
          <div className="panel-title">当前参与人</div>
          <p className="keyword-pill">{activeLabel || "已验证"}</p>
          <button type="button" className="ghost-btn" onClick={() => setPhase("gate")}>
            更换口令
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
          <p className="hint">
            {activeLabel ? `「${activeLabel}」· ` : ""}
            已锁定，不能重抽
          </p>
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
          <p className="hint">进行中不公开他人结果。全部抽完或发起人完成后才会揭晓完整榜。</p>
          <button type="button" className="ghost-btn" onClick={() => void refresh()}>
            刷新进度
          </button>
        </section>
      )}

      <Toast message={toast} />
    </main>
  );
}
