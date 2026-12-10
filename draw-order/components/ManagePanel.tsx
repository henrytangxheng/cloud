"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AvatarMark, Toast } from "./ui";

type KeywordStatus = {
  keyword: string;
  key: string;
  number: number | null;
  drawnAt: string | null;
  drawn: boolean;
};

type ManageView = {
  code: string;
  size: number;
  drawnCount: number;
  remaining: number;
  completed: boolean;
  markedCompleted: boolean;
  keywords: KeywordStatus[];
  drawn: KeywordStatus[];
  pending: KeywordStatus[];
  keywordListText: string;
};

export default function ManagePanel({ code, hostToken }: { code: string; hostToken: string }) {
  const [view, setView] = useState<ManageView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);

  const tokenQuery = `?t=${encodeURIComponent(hostToken)}`;

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/draws/${encodeURIComponent(code)}/manage${tokenQuery}`, {
      cache: "no-store",
    });
    if (res.status === 403) {
      setError("管理令牌无效，无法进入管理页");
      return null;
    }
    if (res.status === 404) {
      setError("抽签不存在");
      return null;
    }
    if (!res.ok) {
      setError("加载失败");
      return null;
    }
    const json = (await res.json()) as ManageView;
    setView(json);
    setError(null);
    return json;
  }, [code, tokenQuery]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  function absolute(path: string) {
    return `${window.location.origin}${path}`;
  }

  async function copy(value: string, okMsg: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(okMsg);
    } catch {
      showToast("复制失败");
    }
  }

  async function act(action: string, keyword?: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/draws/${encodeURIComponent(code)}/manage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, t: hostToken, keyword }),
      });
      const json = (await res.json()) as ManageView & { deleted?: boolean; error?: string };
      if (!res.ok) {
        showToast(
          json.error === "forbidden"
            ? "令牌无效"
            : json.error === "completed"
              ? "已完成后不能重置"
              : "操作失败",
        );
        return;
      }
      if (json.deleted) {
        setDeleted(true);
        setView(null);
        showToast("已删除该场抽签");
        return;
      }
      setView(json as ManageView);
      showToast(action === "complete" ? "已完成抽签，结果已公开" : "已更新");
    } catch {
      showToast("网络异常");
    } finally {
      setBusy(false);
    }
  }

  if (deleted) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="lead">该场抽签已删除。</p>
        <Link className="cta linkish" href="/">
          返回首页
        </Link>
      </main>
    );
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

  if (!view) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="loading">加载管理页…</p>
      </main>
    );
  }

  const shareUrl = absolute(`/d/${view.code}`);
  const manageUrl = absolute(`/d/${view.code}/manage${tokenQuery}`);

  return (
    <main className="app-shell">
      <h1 className="brand">抽签管理</h1>
      <p className="lead">
        已抽 {view.drawnCount}/{view.size}
        {view.completed ? " · 已完成" : " · 进行中"}
      </p>

      <section className="panel">
        <div className="panel-title">快捷复制</div>
        <p className="mono-box">{shareUrl}</p>
        <div className="secondary-row">
          <button type="button" className="secondary" onClick={() => copy(shareUrl, "已复制抽签链接")}>
            复制抽签链接
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => copy(view.keywordListText, "已复制关键字清单")}
          >
            复制关键字
          </button>
        </div>
        <button
          type="button"
          className="secondary full"
          style={{ marginTop: 10 }}
          onClick={() => copy(manageUrl, "已复制管理链接")}
        >
          复制管理链接
        </button>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">完整顺序榜</div>
          <button type="button" className="ghost-btn" disabled={busy} onClick={() => void refresh()}>
            刷新
          </button>
        </div>
        {view.drawn.length === 0 ? (
          <p className="empty">还没有人抽签</p>
        ) : (
          <div className="rank-list">
            {view.drawn.map((e) => (
              <div key={e.key} className="rank-item">
                <div className="rank-no">{e.number}</div>
                <AvatarMark label={e.keyword} />
                <div className="row-main">
                  <div className="member-name">{e.keyword}</div>
                  <button
                    type="button"
                    className="ghost-btn"
                    disabled={busy || view.completed}
                    onClick={() => {
                      if (window.confirm(`重置「${e.keyword}」的号码？`)) {
                        void act("reset", e.keyword);
                      }
                    }}
                  >
                    重置
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-title">未抽关键字（{view.pending.length}）</div>
        {view.pending.length === 0 ? (
          <p className="empty">全部已抽完</p>
        ) : (
          <div className="chip-list">
            {view.pending.map((e) => (
              <span key={e.key} className="chip">
                {e.keyword}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-title">管理操作</div>
        <div className="secondary-row">
          <button
            type="button"
            className="secondary"
            disabled={busy || view.completed}
            onClick={() => {
              if (
                window.confirm(
                  view.pending.length > 0
                    ? "仍有未抽关键字。完成后将禁止继续抽签，并向参与者公开完整结果榜。确定？"
                    : "确认完成本场抽签并公开结果榜？",
                )
              ) {
                void act("complete");
              }
            }}
          >
            {view.completed ? "已完成" : "完成抽签"}
          </button>
          <button
            type="button"
            className="secondary danger"
            disabled={busy}
            onClick={() => {
              if (window.confirm("确定删除该场抽签？此操作不可恢复。")) {
                void act("delete");
              }
            }}
          >
            删除抽签
          </button>
        </div>
        <Link className="ghost-btn block" href={`/d/${view.code}`}>
          打开抽签页
        </Link>
      </section>

      <Toast message={toast} />
    </main>
  );
}
