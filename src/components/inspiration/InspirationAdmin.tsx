"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { InspirationPerson, InspirationSettings } from "@/lib/inspiration/types";
import { ForecastDesk } from "./ForecastDesk";

/**
 * Admin management UI for the Inspiration of the Day pipeline.
 * Client component: add people, trigger research, schedule features, and
 * toggle admin/auto mode — all against /api/inspiration/admin.
 */

type AdminAction = "add" | "research" | "delete" | "feature" | "unfeature" | "mode" | "auto-pick";

interface AdminResponse {
  ok?: boolean;
  person?: InspirationPerson;
  settings?: InspirationSettings;
  message?: string;
  error?: string;
}

const STATUS_STYLES: Record<string, string> = {
  queued: "bg-surface-3 text-muted",
  researching: "bg-indigo/15 text-indigo",
  ready: "bg-emerald-600/15 text-emerald-700",
  failed: "bg-red-600/10 text-red-700",
};

export function InspirationAdmin({
  initialPeople,
  initialSettings,
}: {
  initialPeople: InspirationPerson[];
  initialSettings: InspirationSettings;
}) {
  const [people, setPeople] = useState<InspirationPerson[]>(initialPeople);
  const [settings, setSettings] = useState<InspirationSettings>(initialSettings);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const show = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 5000);
  }, []);

  const act = useCallback(
    async (action: AdminAction, payload: Record<string, unknown> = {}, busyKey?: string) => {
      setBusy(busyKey ?? action);
      try {
        const res = await fetch("/api/inspiration/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...payload }),
        });
        const data = (await res.json()) as AdminResponse;
        if (!res.ok) {
          show("err", data.error ?? `Request failed (${res.status})`);
          return null;
        }
        if (data.person) {
          setPeople((prev) => {
            const idx = prev.findIndex((p) => p.id === data.person!.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = data.person!;
              return next;
            }
            return [data.person!, ...prev];
          });
        }
        if (data.settings) setSettings(data.settings);
        return data;
      } catch (err) {
        show("err", err instanceof Error ? err.message : "Network error");
        return null;
      } finally {
        setBusy(null);
      }
    },
    [show],
  );

  // Poll while any person is researching so the UI updates when done.
  const anyResearching = people.some((p) => p.status === "researching");
  useEffect(() => {
    if (!anyResearching) return;
    const t = window.setInterval(async () => {
      try {
        const res = await fetch("/api/inspiration", { cache: "no-store" });
        const data = (await res.json()) as { people?: InspirationPerson[] };
        if (Array.isArray(data.people)) {
          // Merge status updates into the full records we already have.
          setPeople((prev) =>
            prev.map((p) => {
              const update = data.people!.find((u) => u.id === p.id);
              return update ? { ...p, status: update.status, researchedAt: update.researchedAt } : p;
            }),
          );
        }
      } catch {
        // keep polling
      }
    }, 4000);
    return () => window.clearInterval(t);
  }, [anyResearching]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const data = await act("add", { name: trimmed, note: note.trim() || undefined, research: true }, "add");
    if (data?.person) {
      show("ok", `${data.person.name} added — researching across the web now.`);
      setName("");
      setNote("");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      {/* Toast */}
      {toast ? (
        <div
          className={`fixed bottom-20 right-5 z-50 max-w-sm rounded-md border p-4 shadow-lg sm:bottom-5 ${
            toast.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
              : "border-red-500/40 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100"
          }`}
        >
          <p className="text-sm font-medium">{toast.text}</p>
        </div>
      ) : null}

      {/* Mode switch */}
      <section className="paper-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-xl font-semibold text-ink">Selection mode</h2>
            <p className="mt-1 max-w-xl text-[13px] leading-5 text-muted">
              <strong className="text-ink">Editor mode</strong>: you pick every person.{" "}
              <strong className="text-ink">Auto mode</strong>: the engine scans the live story
              archive, scores people by cross-source popularity, and selects the next one
              automatically.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(["admin", "auto"] as const).map((m) => (
              <button
                key={m}
                onClick={() => act("mode", { mode: m })}
                disabled={busy === "mode"}
                className={`rounded-sm border px-4 py-2 text-sm font-semibold transition ${
                  settings.mode === m
                    ? "border-gold bg-gold text-navy-deep"
                    : "border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold"
                }`}
              >
                {m === "admin" ? "Editor picks" : "Auto (popularity)"}
              </button>
            ))}
          </div>
        </div>
        {settings.mode === "auto" ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-rule pt-4">
            <button
              onClick={() => act("auto-pick")}
              disabled={busy === "auto-pick"}
              className="gold-gradient rounded-sm px-4 py-2 text-sm font-semibold text-navy-deep disabled:opacity-50"
            >
              {busy === "auto-pick" ? "Scanning…" : "Run popularity scan now"}
            </button>
            <span className="text-[12px] text-muted">
              {settings.lastAutoScanAt
                ? `Last scan: ${new Date(settings.lastAutoScanAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
                : "Never scanned"}
            </span>
          </div>
        ) : null}
      </section>

      {/* Add person */}
      <section className="paper-card mt-6 p-6">
        <h2 className="font-serif-display text-xl font-semibold text-ink">Add a person</h2>
        <p className="mt-1 text-[13px] text-muted">
          The engine will search Wikipedia, news, the open web, Hacker News, Reddit, GitHub,
          arXiv, and YouTube — then synthesize the dossier.
        </p>
        <form onSubmit={handleAdd} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Person's name — e.g. Naval Ravikant"
            className="flex-1 rounded-sm border border-rule bg-surface px-4 py-3 text-sm text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none"
            required
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional focus note — e.g. focus on the AngelList era"
            className="flex-1 rounded-sm border border-rule bg-surface px-4 py-3 text-sm text-ink placeholder:text-muted/70 focus:border-gold focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy === "add"}
            className="gold-gradient rounded-sm px-6 py-3 text-sm font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            {busy === "add" ? "Researching…" : "Add & research"}
          </button>
        </form>
      </section>

      {/* Pipeline table */}
      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-display text-xl font-semibold text-ink">
            Pipeline — {people.length} {people.length === 1 ? "person" : "people"}
          </h2>
          <Link
            href="/inspiration"
            className="text-[12px] font-medium text-ink-soft underline decoration-gold/60 underline-offset-4 transition hover:text-gold"
          >
            View the public page →
          </Link>
        </div>

        {people.length === 0 ? (
          <div className="paper-card mt-4 p-8 text-center">
            <p className="text-sm text-muted">
              Nobody in the pipeline yet. Add the first person above.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {people.map((p) => (
              <div key={p.id} className="paper-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/inspiration/${p.id}`}
                        className="font-serif-display text-lg font-semibold text-ink transition hover:text-gold"
                      >
                        {p.name}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${STATUS_STYLES[p.status] ?? "bg-surface-3 text-muted"}`}
                      >
                        {p.status}
                      </span>
                      <span className="rounded-full border border-rule px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-muted">
                        {p.addedBy === "auto" ? "auto" : "editor"}
                      </span>
                      {p.featuredOn ? (
                        <span className="rounded-full border border-gold/50 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-gold">
                          featured {p.featuredOn}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
                      {p.dossier
                        ? p.dossier.whyInspiring.slice(0, 180) + (p.dossier.whyInspiring.length > 180 ? "…" : "")
                        : p.status === "failed"
                          ? `Research failed: ${p.lastError ?? "unknown error"}`
                          : p.status === "researching"
                            ? "Researching across the web…"
                            : "Queued for research."}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[10.5px] text-muted">
                      <span className="tnum">{p.findings.length} findings</span>
                      {p.sourcesQueried.length > 0 ? (
                        <span>{p.sourcesQueried.length} sources queried</span>
                      ) : null}
                      {p.popularityScore && p.popularityScore > 0 ? (
                        <span className="tnum">popularity {Math.round(p.popularityScore)}</span>
                      ) : null}
                      {p.dossier ? (
                        <span className="tnum">momentum {p.dossier.momentumScore}/100</span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      onClick={() => act("research", { id: p.id }, `research-${p.id}`)}
                      disabled={busy === `research-${p.id}` || p.status === "researching"}
                      className="rounded-sm border border-rule bg-surface px-3 py-2 text-[12px] font-medium text-ink-soft transition hover:border-gold hover:text-gold disabled:opacity-50"
                    >
                      {busy === `research-${p.id}` || p.status === "researching"
                        ? "Researching…"
                        : p.findings.length > 0
                          ? "Re-research"
                          : "Research"}
                    </button>
                    {p.featuredOn ? (
                      <button
                        onClick={() => act("unfeature", { id: p.id }, `unfeature-${p.id}`)}
                        disabled={busy === `unfeature-${p.id}`}
                        className="rounded-sm border border-rule bg-surface px-3 py-2 text-[12px] font-medium text-ink-soft transition hover:border-gold hover:text-gold disabled:opacity-50"
                      >
                        Unfeature
                      </button>
                    ) : (
                      <button
                        onClick={() => act("feature", { id: p.id }, `feature-${p.id}`)}
                        disabled={busy === `feature-${p.id}` || p.status !== "ready"}
                        className="rounded-sm border border-gold/60 bg-gold/10 px-3 py-2 text-[12px] font-semibold text-gold transition hover:bg-gold hover:text-navy-deep disabled:opacity-40"
                        title={p.status !== "ready" ? "Research must complete first" : undefined}
                      >
                        Feature today
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (window.confirm(`Remove ${p.name} from the pipeline?`)) {
                          act("delete", { id: p.id }, `delete-${p.id}`).then((data) => {
                            if (data?.ok) {
                              setPeople((prev) => prev.filter((x) => x.id !== p.id));
                              show("ok", `${p.name} removed.`);
                            }
                          });
                        }
                      }}
                      disabled={busy === `delete-${p.id}`}
                      className="rounded-sm border border-red-500/30 bg-red-500/5 px-3 py-2 text-[12px] font-medium text-red-700 transition hover:bg-red-500/15 disabled:opacity-50 dark:text-red-400"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Forecast desk — ledger statuses + open-studio moderation */}
      <ForecastDesk />

      {/* How it works */}
      <section className="mt-10 border-t border-rule pt-6">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
          How the pipeline works
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-4">
          {[
            { n: "01", t: "You add a name", b: "Or auto mode picks the most-cross-mentioned person in the last 48h of stories." },
            { n: "02", t: "The engine researches", b: "Wikipedia, DuckDuckGo web + news, Hacker News, Reddit, GitHub, arXiv, YouTube — in parallel." },
            { n: "03", t: "The dossier is synthesized", b: "An LLM distills the findings into achievements, quotes, predictions, lessons — in our own words." },
            { n: "04", t: "It goes live daily", b: "The scheduler features one person per day; the public page shows today's pick plus the archive." },
          ].map((s) => (
            <div key={s.n} className="paper-card p-4">
              <div className="font-serif-display text-2xl text-gold tnum">{s.n}</div>
              <h3 className="mt-1 font-serif-display text-base font-semibold text-ink">{s.t}</h3>
              <p className="mt-1 text-[12px] leading-5 text-muted">{s.b}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
