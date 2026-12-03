import type { ReactNode } from "react";

/**
 * The shell every trust page shares (about, sources, methodology, privacy,
 * terms). These are the pages a skeptical reader visits when deciding whether
 * to believe us, so they are printed plainly — no metaphor, no atrium, no
 * dossier folder: a title, a standfirst, and honest sections.
 */
export function TrustPage({
  eyebrow,
  title,
  standfirst,
  updated,
  children,
}: {
  eyebrow: string;
  title: string;
  standfirst: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <>
      <header className="border-b border-rule bg-navy-deep text-white">
        <div className="mx-auto max-w-3xl px-5 pb-12 pt-12 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.3em] text-gold">{eyebrow}</div>
          <h1 className="mt-3 font-serif-display text-4xl font-semibold leading-tight sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-7 text-white/70">{standfirst}</p>
          {updated ? (
            <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-white/45">
              Last reviewed {updated}
            </p>
          ) : null}
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <div className="space-y-10">{children}</div>
      </div>
    </>
  );
}

/** One titled section of a trust page. */
export function TrustSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="font-serif-display text-2xl font-semibold text-ink">{title}</h2>
      <div className="mt-3 space-y-3 text-[14.5px] leading-7 text-ink-soft">{children}</div>
    </section>
  );
}

/** A plain list that reads like a contract clause rather than a feature list. */
export function TrustList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
