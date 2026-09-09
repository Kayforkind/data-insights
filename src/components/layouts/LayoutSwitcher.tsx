"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ENTRIES = [{ href: "/layouts/fusion", name: "★ Fusion" }] as const;

/**
 * Sticky switcher for the layout preview. Reduced to the single surviving
 * layout (Fusion) after the gallery competition; the other ten were removed.
 */
export function LayoutSwitcher() {
  const path = usePathname();
  const current = ENTRIES.find((e) => path === e.href)?.name ?? "Fusion";

  return (
    <div className="sticky top-0 z-50 border-b border-gold/25 bg-navy-deep/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 sm:px-8">
        <Link
          href="/layouts"
          className="font-serif-display text-sm font-semibold tracking-wide text-white"
        >
          Layout Preview<span className="text-gold/70"> · {current}</span>
        </Link>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {ENTRIES.map((e) => {
            const active = path === e.href;
            return (
              <Link
                key={e.href}
                href={e.href}
                className={`rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] transition ${
                  active
                    ? "bg-gold text-navy-deep"
                    : "border border-gold/40 text-gold/90 hover:bg-gold/10"
                }`}
              >
                {e.name}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
