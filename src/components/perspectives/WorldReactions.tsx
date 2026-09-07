import type { PerspectiveRecord } from "@/lib/perspectives";
import type { StoryEdge } from "@/lib/storyEdges";

/**
 * "What the world is saying" — the perspectives room on the story page
 * (plan note 02 §4). Lens cards by stance, the cross-language tension strip,
 * the witness videos, and the honesty labels. Server component: the record is
 * read on the server and passed in; nothing client-side is needed.
 *
 * Honesty rules rendered here:
 * - machine-translation label on translated quotes
 * - `n of m comments read` on each witness card
 * - capture-path label; honest empty state when nothing was captured
 */

const STANCE_META: Record<string, { label: string; tone: string }> = {
  supportive: { label: "Supportive", tone: "border-emerald-500/40 bg-emerald-500/[0.06]" },
  skeptical: { label: "Skeptical", tone: "border-amber-500/40 bg-amber-500/[0.06]" },
  critical: { label: "Critical", tone: "border-rose-500/40 bg-rose-500/[0.06]" },
  "regional-lens": { label: "Regional lens", tone: "border-sky-500/40 bg-sky-500/[0.06]" },
  correction: { label: "Correction", tone: "border-violet-500/40 bg-violet-500/[0.06]" },
  humor: { label: "Humor & memes", tone: "border-gold/40 bg-gold/[0.06]" },
  "off-topic": { label: "Off-topic", tone: "border-rule bg-surface" },
};

const LANG_LABELS: Record<string, string> = {
  en: "English", ur: "Urdu", hi: "Hindi", ar: "Arabic", zh: "Chinese",
  es: "Spanish", fr: "French", de: "German", ru: "Russian",
};

function langLabel(code: string | undefined): string {
  if (!code) return "language unknown";
  return LANG_LABELS[code] ?? code.toUpperCase();
}

function quoteUpTo60Words(text: string): string {
  const words = text.split(/\s+/);
  return words.length <= 60 ? text : `${words.slice(0, 60).join(" ")}…`;
}

export function WorldReactions({
  record,
  edges,
  edgeStories,
}: {
  record: PerspectiveRecord | null;
  edges: StoryEdge[];
  edgeStories: Map<string, { id: string; title: string; url: string; publishedAt: number }>;
}) {
  if ((!record || record.comments.length === 0) && edges.length === 0) {
    return null; // honest empty: the room simply doesn't render with no data
  }

  const visible = record?.comments.filter((c) => c.status !== "removed") ?? [];
  const clusters = record?.clusters ?? [];
  const tensions = record?.tensions ?? [];
  const commentsById = new Map(visible.map((c) => [c.id, c]));

  return (
    <section className="mt-8 rounded-md border border-gold/40 bg-gradient-to-br from-surface to-surface-2 p-6 shadow-sm">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
        ◆ What the world is saying
      </h2>
      {record ? (
        <p className="mt-1 text-[12px] text-muted">
          Synthesized from {visible.length} comments across {record.videos.length} video
          {record.videos.length === 1 ? "" : "s"} · capture: {record.captureMethod === "youtube-api" ? "YouTube API" : record.captureMethod === "yt-dlp" ? "yt-dlp (keyless)" : record.captureMethod}
          {record.synthesis === "captured-only" ? " · keyword clusters only (LLM synthesis pending)" : ""}
          {" "}· window: last 14 days
        </p>
      ) : (
        <p className="mt-1 text-[12px] text-muted">Connections only — perspective capture has not run for this story.</p>
      )}

      {clusters.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {clusters.map((cluster) => {
            const meta = STANCE_META[cluster.stance] ?? STANCE_META["off-topic"];
            return (
              <div key={cluster.stance} className={`rounded-md border p-4 ${meta.tone}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-soft">
                    {meta.label}
                  </span>
                  <span className="font-serif text-lg text-ink">{Math.round(cluster.share * 100)}%</span>
                </div>
                {cluster.summary ? (
                  <p className="mt-1.5 text-[13px] leading-5 text-ink">{cluster.summary}</p>
                ) : (
                  <p className="mt-1.5 text-[13px] italic leading-5 text-muted">Captured, not yet synthesized.</p>
                )}
                <div className="mt-2 flex flex-wrap gap-1">
                  {cluster.languages.map((l) => (
                    <span key={l} className="rounded-full border border-rule px-2 py-0.5 text-[10px] text-muted">
                      {langLabel(l)}
                    </span>
                  ))}
                </div>
                {cluster.sampleCommentIds.length > 0 ? (
                  <ul className="mt-3 space-y-2 border-t border-rule pt-2.5">
                    {cluster.sampleCommentIds.map((id) => {
                      const c = commentsById.get(id);
                      if (!c || c.status === "removed") return null;
                      const pending = c.status === "pending";
                      return (
                        <li key={id} className="text-[12.5px] leading-5 text-ink-soft">
                          <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-ink">
                            “{quoteUpTo60Words(pending ? "comment awaiting review" : c.translated ?? c.text)}”
                          </a>
                          <span className="text-muted"> — {c.author}{pending ? " (pending review)" : ""}{c.translated ? " · translated" : ""}</span>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {tensions.length > 0 ? (
        <div className="mt-4 border-t border-gold/30 pt-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Cross-language tensions</h3>
          <ul className="mt-2 space-y-1.5">
            {tensions.map((t, i) => (
              <li key={i} className="font-serif text-[13.5px] italic leading-6 text-ink">{t}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {record && record.videos.length > 0 ? (
        <div className="mt-4 border-t border-rule pt-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">The witnesses</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {record.videos.map((v) => (
              <li key={v.videoId} className="rounded-md border border-rule bg-surface p-3">
                <a href={v.url} target="_blank" rel="noopener noreferrer nofollow" className="text-[13px] font-medium text-ink hover:text-ink-soft">
                  {v.title}
                </a>
                <p className="mt-0.5 text-[11px] text-muted">
                  {v.channel} · {langLabel(v.language)} · {v.matchReason} · study: {v.studyState}
                  {v.commentsFetched > 0 ? ` · ${v.commentsKept} of ${v.commentsFetched} comments read` : ""}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {edges.length > 0 ? (
        <div className="mt-4 border-t border-rule pt-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">The thread &amp; tensions</h3>
          <ul className="mt-2 space-y-1.5">
            {edges.map((edge) => {
              const other = edgeStories.get(edge.to);
              if (!other) return null;
              return (
                <li key={`${edge.to}-${edge.type}`} className="text-[12.5px] leading-5">
                  <span className="mr-1.5 rounded-full border border-gold/40 px-2 py-0.5 text-[10px] uppercase tracking-wide text-gold">
                    {edge.type}
                  </span>
                  <a href={`/story/${other.id}`} className="text-ink hover:text-ink-soft">{other.title}</a>
                  <span className="text-muted"> — {edge.reason}</span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
