"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { cryptoShuffle } from "@/lib/random";
import type { BootstrapResponse, Participant } from "@/lib/types";

function Avatar({ name, src }: { name: string; src: string }) {
  const initial = name.slice(0, 1) || "?";
  if (!src) {
    return (
      <div className="avatar" aria-hidden>
        {initial}
      </div>
    );
  }
  return (
    <div className="avatar" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        onError={(e) => {
          e.currentTarget.style.display = "none";
          e.currentTarget.parentElement!.textContent = initial;
        }}
      />
    </div>
  );
}

function formatResult(order: Participant[]): string {
  return order.map((p, i) => `${i + 1}. ${p.name}`).join("\n");
}

export default function DrawApp() {
  const [data, setData] = useState<BootstrapResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [order, setOrder] = useState<Participant[] | null>(null);
  const [shuffling, setShuffling] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/bootstrap", { cache: "no-store" });
        if (!res.ok) throw new Error("加载失败");
        const json = (await res.json()) as BootstrapResponse;
        if (cancelled) return;
        setData(json);
        const next: Record<string, boolean> = {};
        for (const m of json.members) next[m.id] = true;
        setSelected(next);

        if (json.configured && !json.user && json.authUrl) {
          const ua = navigator.userAgent.toLowerCase();
          const inWeChat = ua.includes("micromessenger") || ua.includes("wxwork");
          if (inWeChat) {
            window.location.href = json.authUrl;
          }
        }
      } catch {
        if (!cancelled) setError("无法加载参与人，请稍后重试");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedMembers = useMemo(() => {
    if (!data) return [];
    return data.members.filter((m) => selected[m.id]);
  }, [data, selected]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 1800);
  }

  function toggleAll(on: boolean) {
    if (!data) return;
    const next: Record<string, boolean> = {};
    for (const m of data.members) next[m.id] = on;
    setSelected(next);
  }

  function toggleOne(id: string) {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function runDraw() {
    if (selectedMembers.length < 2) {
      showToast("请至少选择 2 人");
      return;
    }
    setShuffling(true);
    setOrder(null);
    await new Promise((r) => setTimeout(r, 700));
    const next = cryptoShuffle(selectedMembers);
    startTransition(() => {
      setOrder(next);
      setShuffling(false);
    });
  }

  async function copyResult() {
    if (!order) return;
    const text = `汇报顺序\n${formatResult(order)}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast("已复制结果");
    } catch {
      showToast("复制失败，请长按手动复制");
    }
  }

  async function shareResult() {
    if (!order) return;
    const text = `汇报顺序\n${formatResult(order)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "汇报顺序", text });
        return;
      } catch {
        /* fall through */
      }
    }
    await copyResult();
  }

  if (error) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="error">{error}</p>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="app-shell">
        <h1 className="brand">抽签汇报</h1>
        <p className="loading">正在准备参与人…</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <h1 className="brand">抽签汇报</h1>
      <p className="lead">勾选参与人，一键生成公平随机的汇报顺序。</p>

      {data.mode === "demo" && (
        <div className="banner" role="status">
          演示模式：企业微信凭据未配置，当前展示示例人员。配置
          WECOM_CORPID / WECOM_AGENTID / WECOM_SECRET 后即可拉取真实通讯录。
        </div>
      )}

      {data.configured && !data.user && data.authUrl && (
        <div className="banner" role="status">
          已启用企业微信。请在企业微信/微信内打开以自动登录，或
          <a href={data.authUrl}> 点击授权 </a>。
        </div>
      )}

      {data.user && (
        <div className="user-chip">
          <Avatar name={data.user.name} src={data.user.avatar} />
          <span>{data.user.name}</span>
          {data.mode === "demo" ? <span>· 演示</span> : <span>· 已登录</span>}
        </div>
      )}

      <section className="panel" aria-label="参与人">
        <div className="panel-head">
          <div className="panel-title">
            参与人 · 已选 {selectedMembers.length}/{data.members.length}
          </div>
          <div>
            <button type="button" className="ghost-btn" onClick={() => toggleAll(true)}>
              全选
            </button>
            <button type="button" className="ghost-btn" onClick={() => toggleAll(false)}>
              清空
            </button>
          </div>
        </div>

        {data.members.length === 0 ? (
          <p className="empty">暂无成员</p>
        ) : (
          <div className="member-list">
            {data.members.map((m) => {
              const on = !!selected[m.id];
              return (
                <label key={m.id} className={`member ${on ? "on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleOne(m.id)}
                    aria-label={`选择 ${m.name}`}
                  />
                  <Avatar name={m.name} src={m.avatar} />
                  <span className="member-name">{m.name}</span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {order && (
        <section className="panel" aria-label="抽签结果" style={{ marginTop: 14 }}>
          <div className="panel-head">
            <div className="panel-title">汇报顺序</div>
          </div>
          <div className="rank-list">
            {order.map((p, index) => (
              <div
                key={`${p.id}-${index}`}
                className="rank-item"
                style={{ animationDelay: `${index * 70}ms` }}
              >
                <div className="rank-no">{index + 1}</div>
                <Avatar name={p.name} src={p.avatar} />
                <div className="member-name">{p.name}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="cta-wrap">
        <button
          type="button"
          className={`cta ${shuffling ? "shuffling" : ""}`}
          onClick={runDraw}
          disabled={shuffling || selectedMembers.length < 2}
        >
          {shuffling ? "抽签中…" : order ? "重新抽签" : "一键抽签"}
        </button>
        {order && (
          <div className="secondary-row">
            <button type="button" className="secondary" onClick={copyResult}>
              复制结果
            </button>
            <button type="button" className="secondary" onClick={shareResult}>
              分享结果
            </button>
          </div>
        )}
      </div>

      {toast && (
        <div
          role="status"
          style={{
            position: "fixed",
            left: "50%",
            bottom: 88,
            transform: "translateX(-50%)",
            background: "rgba(20,35,28,0.92)",
            color: "#fff",
            padding: "10px 14px",
            borderRadius: 999,
            fontSize: 14,
            zIndex: 20,
            whiteSpace: "nowrap",
          }}
        >
          {toast}
        </div>
      )}
    </main>
  );
}
