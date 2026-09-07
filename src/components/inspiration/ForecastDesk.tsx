"use client";

import { useCallback, useEffect, useState } from "react";
import type { ForecastTrackRecord } from "@/lib/inspiration/forecastTracking";
import type { CommunityIdea } from "@/lib/inspiration/communityIdeas";

/**
 * The admin forecast desk — the only surface that can move a forecast to
 * "supported", "weakened", or "contradicted". The engine's own evaluations
 * are displayed read-only. Pending community submissions are moderated here
 * too (publish / hide), keeping moderation decisions in one place.
 */

const STATUS_OPTIONS = ["open", "supported", "weakened", "contradicted"] as const;
type SettableStatus = (typeof STATUS_OPTIONS)[number];

const STATUS_STYLES: Record<string, string> = {
  open: "border-rule text-muted",
  "signal-hit": "border-indigo/50 text-indigo",
  supported: "border-emerald-500/50 text-emerald-600 dark:text-emerald-400",
  weakened: "border-gold/60 text-gold",
  contradicted: "border-red-500/50 text-red-600 dark:text-red-400",
  retired: "border-dashed border-rule text-muted",
};

export function ForecastDesk() {
  const [tracking, setTracking] = useState<ForecastTrackRecord[]>([]);
  const [leaders, setLeaders] = useState<{ id: string; name: string }[]>([]);
  const [pending, setPending] = useState<CommunityIdea[]>([]);
  const [published, setPublished] = useState<CommunityIdea[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const leaderName = useCallback(
    (id: string) => leaders.find((leader) => leader.id === id)?.name ?? id,
    [leaders],
  );

  const load = useCallback(async () => {
    try {
      const [forecastRes, ideasRes] = await Promise.all([
        fetch("/api/inspiration/forecasts", { cache: "no-store" }),
        fetch("/api/inspiration/ideas", { cache: "no-store" }),
      ]);
      const forecastData = (await forecastRes.json()) as {
        tracking?: ForecastTrackRecord[];
        leaders?: { id: string; name: string }[];
      };
      const ideasData = (await ideasRes.json()) as { ideas?: CommunityIdea[] };
      setTracking(forecastData.tracking ?? []);
      setLeaders(forecastData.leaders ?? []);
      setPending((ideasData.ideas ?? []).filter((idea) => idea.status === "pending"));
      setPublished((ideasData.ideas ?? []).filter((idea) => idea.status === "published"));
    } catch {
      // keep whatever state we had
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = useCallback(
    async (record: ForecastTrackRecord, status: SettableStatus) => {
      setBusy(record.key);
      try {
        const res = await fetch("/api/inspiration/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "forecast-status",
            id: record.leaderId,
            forecastKey: record.key,
            status,
            note: notes[`${record.leaderId}::${record.key}`] ?? "",
          }),
        });
        const data = (await res.json()) as { ok?: boolean; record?: ForecastTrackRecord; error?: string };
        if (!res.ok || !data.ok || !data.record) {
          console.error(data.error ?? "forecast status update failed");
          return;
        }
        setTracking((prev) => prev.map((item) => (item.leaderId === record.leaderId && item.key === record.key ? data.record! : item)));
      } finally {
        setBusy(null);
      }
    },
    [notes],
  );

  const moderateIdea = useCallback(
    async (idea: CommunityIdea, status: "published" | "hidden") => {
      setBusy(idea.id);
      try {
        const res = await fetch("/api/inspiration/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "idea-moderate", ideaId: idea.id, ideaStatus: status }),
        });
        const data = (await res.json()) as { ok?: boolean };
        if (!res.ok || !data.ok) return;
        setPending((prev) => prev.filter((item) => item.id !== idea.id));
        if (status === "hidden") setPublished((prev) => prev.filter((item) => item.id !== idea.id));
        else setPublished((prev) => [idea, ...prev.filter((item) => item.id !== idea.id)]);
      } finally {
        setBusy(null);
      }
    },
    [],
  );

  const live = tracking.filter((record) => record.status !== "retired");

  return (
    <section className="paper-card mt-6 p-6" id="forecast-desk">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-xl font-semibold text-ink">Forecast desk</h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-5 text-muted">
            The engine registers and evaluates forecasts automatically, but only this desk can mark one
            <strong className="text-ink"> supported</strong>, <strong className="text-ink">weakened</strong>, or{" "}
            <strong className="text-ink">contradicted</strong> against real-world outcomes.
          </p>
        </div>
        <button onClick={() => void load()} className="rounded-sm border border-rule bg-surface px-3 py-2 text-[12px] text-ink-soft hover:border-gold hover:text-gold">
          Refresh
        </button>
      </div>

      {!loaded ? (
        <p className="mt-4 text-[13px] text-muted">Loading the ledger…</p>
      ) : live.length === 0 ? (
        <p className="mt-4 text-[13px] text-muted">
          No live forecasts tracked yet — the ledger fills on the next research pass.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {live.map((record) => (
            <div key={`${record.leaderId}::${record.key}`} className="rounded-md border border-rule bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${STATUS_STYLES[record.status]}`}>
                      {record.status}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.1em] text-muted">{leaderName(record.leaderId)}</span>
                    <span className="tnum text-[10px] text-muted">{record.evaluations.length} ledger entries</span>
                  </div>
                  <h3 className="mt-1.5 text-[13.5px] font-semibold leading-5 text-ink">{record.title}</h3>
                  <p className="mt-1 text-[11px] leading-5 text-muted">
                    {record.evaluations[record.evaluations.length - 1]?.note.slice(0, 200) ?? "no evaluations yet"}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <input
                    value={notes[`${record.leaderId}::${record.key}`] ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [`${record.leaderId}::${record.key}`]: e.target.value }))}
                    placeholder="Evidence note (optional)"
                    className="w-48 rounded-sm border border-rule bg-background px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted/60"
                  />
                  {STATUS_OPTIONS.map((status) => (
                    <button
                      key={status}
                      onClick={() => void setStatus(record, status)}
                      disabled={busy === record.key || record.status === status}
                      className={`rounded-sm border px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-40 ${
                        record.status === status ? STATUS_STYLES[status] : "border-rule bg-surface-2 text-ink-soft hover:border-gold hover:text-gold"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pending community submissions */}
      {pending.length > 0 ? (
        <div className="mt-6 border-t border-rule pt-5">
          <h3 className="font-serif-display text-lg font-semibold text-ink">Open studio — awaiting review ({pending.length})</h3>
          <div className="mt-3 space-y-3">
            {pending.map((idea) => (
              <div key={idea.id} className="rounded-md border border-rule bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-[13.5px] font-semibold text-ink">{idea.title}</h4>
                    <p className="mt-1 text-[11px] text-muted">
                      {idea.submittedBy} · {idea.leaderName} · flagged: {idea.moderationNote ?? "unknown"}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-ink-soft">{idea.build}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => void moderateIdea(idea, "published")}
                      disabled={busy === idea.id}
                      className="rounded-sm border border-emerald-500/50 bg-emerald-600/10 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 disabled:opacity-50 dark:text-emerald-400"
                    >
                      Publish
                    </button>
                    <button
                      onClick={() => void moderateIdea(idea, "hidden")}
                      disabled={busy === idea.id}
                      className="rounded-sm border border-red-500/40 bg-red-500/5 px-3 py-1.5 text-[11px] font-semibold text-red-700 disabled:opacity-50 dark:text-red-400"
                    >
                      Hide
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Published submissions — keep the desk able to retract anything live */}
      {published.length > 0 ? (
        <div className="mt-6 border-t border-rule pt-5">
          <h3 className="font-serif-display text-lg font-semibold text-ink">Open studio — live on the board ({published.length})</h3>
          <div className="mt-3 space-y-3">
            {published.map((idea) => (
              <div key={idea.id} className="rounded-md border border-rule bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-[13.5px] font-semibold text-ink">{idea.title}</h4>
                    <p className="mt-1 text-[11px] text-muted">
                      {idea.submittedBy} · {idea.leaderName} · anchored to “{idea.anchorIdea}” · {idea.pressureVotes} pressure-test vote{idea.pressureVotes === 1 ? "" : "s"}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-ink-soft">{idea.build}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => void moderateIdea(idea, "hidden")}
                      disabled={busy === idea.id}
                      className="rounded-sm border border-red-500/40 bg-red-500/5 px-3 py-1.5 text-[11px] font-semibold text-red-700 disabled:opacity-50 dark:text-red-400"
                    >
                      Hide from board
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
