"use client";

import { useCallback, useState } from "react";
import Link from "next/link";

/**
 * Trends admin panel (Obsidian: Trends/00 plan — operations section).
 *
 * The operator's desk for The Wire: per-edition board status, deep-read
 * coverage, collector health (the real reason a source is missing), and
 * manual triggers — full cycle, single edition, perspectives pass, and
 * one-off deep reads. Same interaction pattern as PerspectivesAdmin.
 */

interface GeoStatus {
  geo: string;
  hasBoard: boolean;
  generatedAt?: number;
  nextRunAt?: number;
  dueNow: boolean;
  boardNumber?: number;
}

interface BoardInfo {
  geo: string;
  items: { key: string; title: string; rank: number; deep: string }[];
  model: string | null;
  sources: string[];
  degraded: boolean;
  boardNumber: number;
}

export interface StatusPayload {
  intervalHours: number;
  geos: GeoStatus[];
  anyDue: boolean;
  collectorErrors: Record<string, string>;
  budgets: { perPass: number; perCycle: number; enabled: boolean };
  boards: BoardInfo[];
}

interface RunResult {
  ok?: boolean;
  boards?: { geo: string; ok: boolean; boardNumber?: number; items?: number; model?: string | null; degraded?: boolean; error?: string }[];
  perspectives?: { attempted: number; captured: number; synthesized: number; notes: string[] };
  durationMs?: number;
  error?: string;
  notes?: string[];
}

function ago(ms: number): string {
  const h = (Date.now() - ms) / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 24) return `${h.toFixed(1)}h ago`;
  return `${(h / 24).toFixed(1)}d ago`;
}

function until(ms: number): string {
  const h = (ms - Date.now()) / 3_600_000;
  if (h <= 0) return "due now";
  if (h < 1) return `in ${Math.round(h * 60)}m`;
  return `in ${h.toFixed(1)}h`;
}

const DEEP_LABEL: Record<string, string> = {
  none: "—",
  "captured-only": "captured",
  clustered: "synthesized",
};

export function TrendsAdmin({ initial }: { initial: StatusPayload }) {
  const [status, setStatus] = useState<StatusPayload>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [key, setKey] = useState("");
  const [geo, setGeo] = useState("global");

  const show = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 7000);
  }, []);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/trends/status");
    if (res.ok) setStatus((await res.json()) as StatusPayload);
  }, []);

  const runCycle = useCallback(
    async (body: Record<string, unknown>, label: string) => {
      setBusy(label);
      try {
        const res = await fetch("/api/trends/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = (await res.json()) as RunResult;
        if (!res.ok && !data.notes) {
          show("err", data.error ?? `Request failed (${res.status})`);
          return;
        }
        if (data.boards) {
          const ok = data.boards.filter((b) => b.ok).length;
          show("ok", `Cycle done: ${ok}/${data.boards.length} editions in ${((data.durationMs ?? 0) / 1000).toFixed(0)}s`);
          const lines: string[] = [];
          for (const b of data.boards) {
            lines.push(b.ok ? `[${b.geo}] board #${b.boardNumber} · ${b.items} items · ${b.model ?? "fallback"}${b.degraded ? " · degraded" : ""}` : `[${b.geo}] failed: ${b.error}`);
          }
          if (data.perspectives && data.perspectives.attempted > 0) {
            lines.push(`bridge: ${data.perspectives.captured} captured, ${data.perspectives.synthesized} synthesized of ${data.perspectives.attempted}`);
            for (const n of data.perspectives.notes.slice(0, 3)) lines.push(`  ${n}`);
          }
          setLog((prev) => [...lines.reverse(), ...prev].slice(0, 12));
        } else if (data.notes) {
          show(data.notes.some((n) => n.includes("blocked") || n.includes("failed")) ? "err" : "ok", data.notes.join(" · "));
          setLog((prev) => [data.notes!.join(" · "), ...prev].slice(0, 12));
        }
        await refresh();
      } catch (err) {
        show("err", err instanceof Error ? err.message : "Network error");
      } finally {
        setBusy(null);
      }
    },
    [show, refresh],
  );

  const deepRead = useCallback(async () => {
    if (!key.trim()) return;
    setBusy("deep");
    try {
      const res = await fetch("/api/trends/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: key.trim(), geo }),
      });
      const data = (await res.json()) as RunResult & { ok?: boolean; captured?: boolean; synthesized?: boolean; notes?: string[] };
      if (!res.ok) {
        show("err", data.error ?? `Request failed (${res.status})`);
        return;
      }
      show("ok", `Deep read: captured=${data.captured} synthesized=${data.synthesized}`);
      setLog((prev) => [`deep-read [${geo}] ${key.trim()}: ${data.notes?.join("; ") || "ok"}`, ...prev].slice(0, 12));
      await refresh();
    } catch (err) {
      show("err", err instanceof Error ? err.message : "Network error");
    } finally {
      setBusy(null);
    }
  }, [key, geo, show, refresh]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      {/* Manual triggers */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="paper-card p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Full cycle — every edition</h3>
          <p className="mt-2 text-[12.5px] leading-5 text-ink-soft">
            Shared global collectors once, regional collectors + synthesis per edition, then the
            perspectives bridge ({status.budgets.perCycle} deep reads max, {status.budgets.perPass} per edition).
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => runCycle({}, "all")}
              disabled={busy !== null}
              className="rounded-sm border border-gold/60 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold/20 disabled:opacity-50"
            >
              {busy === "all" ? "Running…" : "Run full cycle"}
            </button>
            <button
              type="button"
              onClick={refresh}
              disabled={busy !== null}
              className="rounded-sm border border-rule px-4 py-2 text-[13px] text-ink-soft transition hover:bg-surface-2 disabled:opacity-50"
            >
              Refresh status
            </button>
          </div>
        </div>

        <div className="paper-card p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">One edition</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            <select
              value={geo}
              onChange={(e) => setGeo(e.target.value)}
              className="rounded-md border border-rule bg-surface px-3 py-2 text-[12.5px] text-ink"
            >
              {status.geos.map((g) => (
                <option key={g.geo} value={g.geo}>{g.geo}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => runCycle({ geo }, `geo:${geo}`)}
              disabled={busy !== null}
              className="rounded-sm border border-gold/60 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold/20 disabled:opacity-50"
            >
              {busy === `geo:${geo}` ? "Running…" : "Run edition"}
            </button>
            <button
              type="button"
              onClick={() => runCycle({ geo, bridgeOnly: true }, `bridge:${geo}`)}
              disabled={busy !== null}
              className="rounded-sm border border-rule px-4 py-2 text-[13px] text-ink-soft transition hover:bg-surface-2 disabled:opacity-50"
            >
              {busy === `bridge:${geo}` ? "Running…" : "Bridge pass only"}
            </button>
          </div>
        </div>
      </div>

      {/* Deep-read one item */}
      <div className="paper-card mt-4 p-5">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Deep-read one trend now</h3>
        <p className="mt-2 text-[12.5px] leading-5 text-ink-soft">
          Runs the full perspectives engine on one board item (discovery → capture → synthesis).
          The item must be on the selected edition&apos;s board.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select value={geo} onChange={(e) => setGeo(e.target.value)} className="rounded-md border border-rule bg-surface px-3 py-2 text-[12.5px] text-ink">
            {status.geos.map((g) => (
              <option key={g.geo} value={g.geo}>{g.geo}</option>
            ))}
          </select>
          <input
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="exact trend key from the board below"
            className="min-w-0 flex-1 rounded-md border border-rule bg-surface px-3 py-2 font-mono text-[12.5px] text-ink"
          />
          <button
            type="button"
            onClick={deepRead}
            disabled={busy !== null || !key.trim()}
            className="rounded-sm border border-gold/60 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-gold transition hover:bg-gold/20 disabled:opacity-50"
          >
            {busy === "deep" ? "Working…" : "Deep read"}
          </button>
        </div>
      </div>

      {/* Per-edition status */}
      <h2 className="mt-10 font-serif-display text-2xl font-semibold text-ink">Editions</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[12.5px]">
          <thead>
            <tr className="border-b border-rule text-[10px] uppercase tracking-[0.14em] text-muted">
              <th className="py-2 pr-3">Edition</th>
              <th className="py-2 pr-3">Board</th>
              <th className="py-2 pr-3">Generated</th>
              <th className="py-2 pr-3">Next run</th>
              <th className="py-2 pr-3">Deep reads</th>
            </tr>
          </thead>
          <tbody>
            {status.boards.map((b) => {
              const st = status.geos.find((g) => g.geo === b.geo);
              const deep = b.items.filter((i) => i.deep !== "none").length;
              const syn = b.items.filter((i) => i.deep === "clustered").length;
              return (
                <tr key={b.geo} className="border-b border-rule/60">
                  <td className="py-2.5 pr-3 font-semibold text-ink">{b.geo}</td>
                  <td className="py-2.5 pr-3 text-ink-soft">#{b.boardNumber} · {b.items.length} items{b.degraded ? " · degraded" : ""}</td>
                  <td className="py-2.5 pr-3 text-ink-soft">{st?.generatedAt ? ago(st.generatedAt) : "—"}</td>
                  <td className="py-2.5 pr-3 text-ink-soft">{st?.nextRunAt ? until(st.nextRunAt) : "—"}</td>
                  <td className="py-2.5 pr-3 text-ink-soft">
                    {deep}/{b.items.length} ({syn} synth) ·{" "}
                    <Link href={`/trends?geo=${b.geo}`} className="text-gold-soft underline decoration-gold/60 underline-offset-4 hover:text-gold">board →</Link>
                  </td>
                </tr>
              );
            })}
            {status.boards.length === 0 ? (
              <tr><td colSpan={5} className="py-4 text-muted">No boards yet — run the full cycle.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Collector health */}
      <h2 className="mt-10 font-serif-display text-2xl font-semibold text-ink">Collector health</h2>
      <p className="mt-1 text-sm text-muted">The real reason each source is missing from the last cycle (empty = all healthy or not yet run).</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {Object.entries(status.collectorErrors).length === 0 ? (
          <p className="text-[12.5px] text-ink-soft">No collector errors recorded.</p>
        ) : (
          Object.entries(status.collectorErrors).map(([source, err]) => (
            <div key={source} className="rounded-md border border-amber-500/40 bg-amber-500/[0.06] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-700">{source}</div>
              <div className="mt-1 font-mono text-[11px] leading-4 text-ink-soft">{err}</div>
            </div>
          ))
        )}
      </div>

      {/* Per-board items with deep-read state */}
      <h2 className="mt-10 font-serif-display text-2xl font-semibold text-ink">Board items</h2>
      {status.boards.slice(0, 3).map((b) => (
        <div key={b.geo} className="mt-4">
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            {b.geo} · board #{b.boardNumber} · {b.model ?? "fallback"} · {b.sources.join(", ")}
          </div>
          <ul className="mt-2 space-y-1">
            {b.items.map((i) => (
              <li key={i.key} className="flex items-center justify-between gap-3 border-b border-rule/40 py-1.5">
                <Link href={`/trends/${encodeURIComponent(i.key)}?geo=${b.geo}`} className="min-w-0 truncate text-[12.5px] text-ink hover:text-indigo">
                  <span className="tnum mr-2 text-gold">{i.rank}</span>
                  {i.title}
                </Link>
                <span className={`shrink-0 text-[10px] uppercase tracking-[0.12em] ${i.deep === "clustered" ? "text-emerald-700" : i.deep === "captured-only" ? "text-amber-700" : "text-muted"}`}>
                  {DEEP_LABEL[i.deep] ?? i.deep}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {/* Run log */}
      {log.length > 0 ? (
        <div className="mt-10 rounded-md border border-rule bg-surface p-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Run log</div>
          <ul className="mt-2 space-y-1 font-mono text-[11px] leading-4 text-ink-soft">
            {log.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-md px-4 py-3 text-[13px] font-medium shadow-lg ${
            toast.kind === "ok" ? "bg-emerald-600 text-white" : "bg-red-600 text-white"
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
