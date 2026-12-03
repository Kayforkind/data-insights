import Link from "next/link";
import { SiteFooterGate } from "./SiteFooterGate";
import { SubscribeForm } from "./SubscribeForm";

/**
 * The attribution footer: the four things a public page owes a reader —
 * where the content comes from, what we do not do with it, who we are, and how
 * to make us fix something. Reachable from every public surface (the gate
 * hides it on the operator desks).
 */
const LINKS = [
  { href: "/launch", label: "Launch a product" },
  { href: "/contact", label: "Contact" },
  { href: "/about", label: "About" },
  { href: "/sources", label: "Sources" },
  { href: "/methodology", label: "Methodology" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function SiteFooter() {
  return (
    <SiteFooterGate>
      <footer className="mt-16 border-t border-white/10 bg-navy-deep text-white/70">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-xl">
              <div className="font-serif-display text-lg font-semibold text-white">
                Navigators<span className="text-gold">Insights</span>
              </div>
              <p className="mt-2 text-[13px] leading-6">
                A daily intelligence brief for founders and innovators, assembled from public
                sources. We keep the publisher&apos;s headline, a feed thumbnail when they provided
                one, a capped teaser, and a link out. We do not store or republish the article
                itself, and our own text is written from what was publicly available to us.
              </p>
            </div>
            <nav aria-label="Trust" className="shrink-0">
              <div className="text-[10px] uppercase tracking-[0.2em] text-white/45">
                How this works
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 text-[13px] sm:grid-cols-1">
                {LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="transition hover:text-gold"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          {/* The acquisition step the audit found missing entirely: a reader
              who liked the brief had nothing to click and no way back. */}
          <div className="mt-8 border-t border-white/10 pt-6">
            <SubscribeForm />
          </div>

          <p className="mt-8 border-t border-white/10 pt-5 text-[11.5px] leading-5 text-white/45">
            Corrections: tell us and we will date the fix. Outbound links go to the original
            publisher, who owns the story — a story page states exactly how much of it we held
            while writing our own lines.
          </p>
        </div>
      </footer>
    </SiteFooterGate>
  );
}
