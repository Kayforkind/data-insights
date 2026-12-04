import Link from "next/link";
import { PostedDate } from "@/components/PostedDate";
import { categoryColor, primaryCategory } from "@/lib/categories";
import type { PortalCardData } from "@/lib/rights";
import { storyPath } from "@/lib/storySlug";
import { SOURCES } from "@/lib/types";

/**
 * Names the other outlets that ran the same event. Clustering happens at
 * render time now, so this is the line that turns "the same story three times"
 * into "one story, three desks" — which is information rather than repetition.
 */
export function AlsoOn({ card, className = "" }: { card: PortalCardData; className?: string }) {
  const others = card.alsoOn ?? [];
  if (others.length === 0) return null;
  const labels = others.map((id) => SOURCES[id]?.label ?? id);
  return (
    <span
      className={`text-[10px] uppercase tracking-[0.14em] text-muted ${className}`}
      title={`${labels.join(", ")} ran the same story — counted once.`}
    >
      Also on {labels.slice(0, 3).join(", ")}
      {labels.length > 3 ? ` +${labels.length - 3}` : ""}
    </span>
  );
}

/** Category dot + label, as a small museum-style chip. */
export function CategoryChip({ card, className = "" }: { card: PortalCardData; className?: string }) {
  const cat = primaryCategory(card.categories);
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] ${className}`}
      style={{ color: categoryColor(cat) }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: categoryColor(cat) }} />
      {cat}
    </span>
  );
}

/** A compact headline link with the source + time line. */
export function HeadlineLine({ card, className = "" }: { card: PortalCardData; className?: string }) {
  return (
    <Link href={storyPath(card)} className={`group block ${className}`}>
      <CategoryChip card={card} />
      <h3 className="mt-1 font-serif-display text-[15px] font-semibold leading-snug text-ink transition group-hover:text-gold-ink">
        {card.title}
      </h3>
      <p className="mt-0.5 text-[11px] text-muted">
        {card.source} · <PostedDate at={card.publishedAt} />
      </p>
    </Link>
  );
}

/** The lead-story block shared by Front Page and Magazine. */
export function LeadBlock({
  card,
  big,
  kicker,
}: {
  card: PortalCardData;
  big?: boolean;
  kicker: string;
}) {
  return (
    <article className="group relative">
      <div
        className={`relative overflow-hidden border border-rule bg-surface ${
          big ? "aspect-[21/10]" : "aspect-[16/9]"
        }`}
      >
        {/* Soft ambient wash so even imageless leads look intentional */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 30% 20%, rgba(201,155,69,0.18), transparent 70%), linear-gradient(160deg, #1b2a4a, #0f1a33)",
          }}
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 sm:p-7">
          <CategoryChip card={card} className="text-gold" />
          <Link href={storyPath(card)}>
            <h2
              className={`mt-2 font-serif-display font-semibold leading-tight text-white drop-shadow ${
                big ? "text-3xl sm:text-5xl" : "text-2xl sm:text-3xl"
              }`}
            >
              {card.title}
            </h2>
          </Link>
          <p className={`mt-2 max-w-2xl text-white/75 ${big ? "text-sm sm:text-base" : "text-sm"}`}>
            {card.dek}
          </p>
          <p className="mt-2 text-[11px] uppercase tracking-[0.18em] text-white/50">
            {kicker} · {card.source} · <PostedDate at={card.publishedAt} />
          </p>
        </div>
      </div>
    </article>
  );
}