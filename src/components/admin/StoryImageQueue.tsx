"use client";

import { useCallback, useState } from "react";
import type { StoryImageDeskSnapshot, StoryImageQueueItem } from "@/lib/storyImageDesk";

const REASON_LABEL: Record<StoryImageQueueItem["reason"], string> = {
  missing: "no image",
  weak: "logo / tile / tiny",
  duplicate: "image reused",
  briefed: "briefed, awaiting paint",
};

/** Stop after this many rounds so a stubborn queue cannot loop forever. */
const MAX_ROUNDS = 40;

/**
 * The art desk: every story still waiting on a real picture, why it was
 * rejected, and one button that paints until the queue drains. The first
 * paint is server-rendered; each round is a bounded server pass, so progress
 * is visible and the browser can walk away between rounds.
 */
export function StoryImageQueue({ initial }: { initial: StoryImageDeskSnapshot }) {
  const [snap, setSnap] = useState<StoryImageDeskSnapshot>(initial);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const paintAll = useCallback(async () => {
    setRunning(true);
    setMessage(null);
    let painted = 0;
    let found = 0;
    let lastTotal = Number.POSITIVE_INFINITY;
    let stalled = 0;

    try {
      for (let round = 0; round < MAX_ROUNDS; round += 1) {
        const res = await fetch("/api/admin/story-images", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "paint", limit: 3 }),
        });
        if (!res.ok) {
          setMessage("Paint request failed — check the admin token.");
          break;
        }
        const data = (await res.json()) as StoryImageDeskSnapshot & {
          result?: { briefed: number; painted: number; found: number };
        };
        painted += data.result?.painted ?? 0;
        found += data.result?.found ?? 0;
        setSnap((prev) => ({
          counts: data.counts,
          pendingTotal: data.pendingTotal,
          pending: data.pending,
          pools: data.pools ?? prev.pools,
        }));

        if (data.pendingTotal === 0) {
          setMessage(`Queue clear — ${painted} illustration(s) painted, ${found} found image(s).`);
          break;
        }
        if (data.pendingTotal >= lastTotal) {
          stalled += 1;
          if (stalled >= 2) {
            setMessage(
              `Studio stalled — the image model or resolver returned nothing for the remaining ${data.pendingTotal} stories. They keep their plates until the next attempt.`,
            );
            break;
          }
        } else {
          stalled = 0;
        }
        lastTotal = data.pendingTotal;
      }
    } catch {
      setMessage("Request failed — is the server up?");
    } finally {
      setRunning(false);
    }
  }, []);

  const { counts, pending, pendingTotal, pools } = snap;
  const pct = counts.total > 0 ? Math.round(((counts.photos + counts.painted) / counts.total) * 100) : 0;

  return (
    <section className="paper-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-xl font-semibold text-ink">Story image desk</h2>
          <p className="mt-1 max-w-2xl text-[12.5px] leading-5 text-muted">
            Stories whose only picture was a logo, a social card or a photo already used on
            another story. A found, rights-clean picture is tried first — the archive&apos;s own
            subject (Wikipedia) and then the story&apos;s concept (a biotech trial finds a
            laboratory) — and only then does the studio paint an illustration.
          </p>
        </div>
        <button
          onClick={() => void paintAll()}
          disabled={running || pendingTotal === 0}
          className="gold-gradient rounded-sm px-4 py-2 text-[12.5px] font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          {running ? "Painting…" : pendingTotal === 0 ? "Queue clear" : "Paint all"}
        </button>
      </div>

      <div className="mt-4 border-t border-rule pt-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-ink-soft">
          <span className="tnum">
            pictures in use <strong className="text-ink">{counts.photos}</strong>
          </span>
          <span className="tnum">
            illustrations <strong className="text-ink">{counts.painted}</strong>
          </span>
          <span className="tnum">
            waiting <strong className="text-ink">{pendingTotal}</strong>
          </span>
          <span className="tnum text-muted">
            reasons — no image {counts.missing} · logo/tile/tiny {counts.weak} · reused{" "}
            {counts.duplicate}
            {counts.briefed > 0 ? ` · briefed ${counts.briefed}` : ""}
          </span>
          {pools ? (
            <span className="tnum text-muted">
              art book <strong className="text-ink-soft">{pools.candidates}</strong> found
              picture{pools.candidates === 1 ? "" : "s"} ready across {pools.phrases} search
              {pools.phrases === 1 ? "" : "es"}
            </span>
          ) : null}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo to-gold transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {message ? <p className="mt-3 text-[12px] text-ink">{message}</p> : null}

      {pending.length > 0 ? (
        <ul className="mt-4 divide-y divide-rule border-t border-rule">
          {pending.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <a
                href={`/story/${item.id}`}
                className="max-w-2xl truncate text-[13px] font-medium text-ink hover:text-gold-ink"
              >
                {item.title}
              </a>
              <span className="flex items-center gap-3 text-[11px] uppercase tracking-[0.12em] text-muted">
                <span>{item.source}</span>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-ink-soft">
                  {REASON_LABEL[item.reason]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 border-t border-rule pt-3 text-[12.5px] text-ink-soft">
          Every story carries a real, un-shared picture.
        </p>
      )}

      {pendingTotal > pending.length ? (
        <p className="mt-3 text-[11.5px] text-muted">
          Showing {pending.length} of {pendingTotal} waiting stories.
        </p>
      ) : null}
    </section>
  );
}
