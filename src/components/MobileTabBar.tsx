"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

/**
 * App-style bottom tab bar (phones only, <sm). Native-feeling navigation for
 * the upcoming mobile app build, with safe-area padding for home indicators.
 *
 * The bar used to carry Home / Daily / Ideas / Inspire / History and nothing
 * else, which left Trends, Weekly, Search, Command and the desks unreachable
 * on a phone without typing a URL — the audit's "easy to miss on mobile".
 * Four destinations that earn their place plus a More sheet that holds the
 * rest, so every public room is at most two taps away.
 */
const TABS = [
  { href: "/", label: "Home", icon: "📰" },
  { href: "/categories", label: "Categories", icon: "🧭" },
  { href: "/trends", label: "Trends", icon: "📈" },
  { href: "/ideas", label: "Ideas", icon: "💡" },
];

/** Rooms gated on content: an empty destination is a promise, not a room. */
const GATED: Record<string, boolean> = { "/inspiration": true };

const MORE = [
  { href: "/health", label: "Health & Mind", icon: "🩺" },
  { href: "/analytics", label: "Data & Money Flows", icon: "📊" },
  { href: "/creators", label: "Creator Studio", icon: "🎬" },
  { href: "/profile", label: "Saved & profile", icon: "🔖" },
  { href: "/report", label: "Daily briefing", icon: "📋" },
  { href: "/weekly", label: "Weekly review", icon: "🗓️" },
  { href: "/launch", label: "Launch feed", icon: "🚀" },
  { href: "/search", label: "Search all stories", icon: "🔍" },
  { href: "/inspiration", label: "Inspiration", icon: "✨" },
  { href: "/history", label: "The archive", icon: "🗂️" },
  { href: "/sources", label: "Sources", icon: "📡" },
  { href: "/methodology", label: "Methodology", icon: "📐" },
  { href: "/about", label: "About", icon: "ℹ️" },
];

/** Shared with the tab bar's own active-state rule, for the gated rooms. */
function isActivePath(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function MobileTabBar({
  hideOnSplash = false,
  showInspiration = false,
}: {
  hideOnSplash?: boolean;
  showInspiration?: boolean;
}) {
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(false);
  // The current path is always offered, even when its room is gated — a tab
  // bar that hides the page you are reading is worse than an empty one.
  const rooms = MORE.filter(
    (entry) => !GATED[entry.href] || showInspiration || isActivePath(pathname, entry.href),
  );

  // Pre-launch the front page is the splash — no tabs leaking the room list.
  if (hideOnSplash && pathname === "/") return null;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const moreActive = rooms.some((entry) => isActive(entry.href));

  return (
    <>
      {sheetOpen ? (
        <div className="sm:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setSheetOpen(false)}
            className="fixed inset-0 z-40 bg-navy-deep/60 backdrop-blur-sm"
          />
          <nav
            id="more-rooms"
            aria-label="More rooms"
            className="fixed inset-x-0 bottom-0 z-50 rounded-t-xl border-t border-white/10 bg-navy-deep px-2 pb-2 pt-3 text-white"
            style={{ paddingBottom: "calc(0.5rem + env(safe-area-inset-bottom, 0px))" }}
          >
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-white/45">
                More rooms
              </span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="rounded-sm px-2 py-1 text-[11px] text-white/60 transition hover:text-gold"
              >
                Close
              </button>
            </div>
            <ul className="grid grid-cols-3 gap-1.5">
              {rooms.map((entry) => (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    // Closed on the tap itself: a sheet left open across a
                    // navigation would cover the page it opened onto.
                    onClick={() => setSheetOpen(false)}
                    aria-current={isActive(entry.href) ? "page" : undefined}
                    className={`flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-center text-[10.5px] font-medium transition ${
                      isActive(entry.href)
                        ? "bg-gold/15 text-gold"
                        : "text-white/70 hover:bg-white/5 hover:text-gold"
                    }`}
                  >
                    <span aria-hidden className="text-lg leading-none">{entry.icon}</span>
                    {entry.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : null}

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-navy-deep/97 backdrop-blur-md sm:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        <div className="grid grid-cols-5">
          {TABS.map((tab) => {
            const active = isActive(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium transition ${
                  active ? "text-gold" : "text-white/55"
                }`}
              >
                <span aria-hidden className="text-base leading-none">{tab.icon}</span>
                {tab.label}
                <span
                  aria-hidden
                  className={`h-0.5 w-6 rounded-full ${active ? "bg-gold" : "bg-transparent"}`}
                />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setSheetOpen((open) => !open)}
            aria-expanded={sheetOpen}
            aria-controls="more-rooms"
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium transition ${
              sheetOpen || moreActive ? "text-gold" : "text-white/55"
            }`}
          >
            <span aria-hidden className="text-base leading-none">⋯</span>
            More
            <span
              aria-hidden
              className={`h-0.5 w-6 rounded-full ${sheetOpen || moreActive ? "bg-gold" : "bg-transparent"}`}
            />
          </button>
        </div>
      </nav>
    </>
  );
}
