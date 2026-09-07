"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * App-style bottom tab bar (phones only, <sm). Native-feeling navigation for
 * the upcoming mobile app build, with safe-area padding for home indicators.
 */
const TABS = [
  { href: "/", label: "Home", icon: "📰" },
  { href: "/report", label: "Daily", icon: "📋" },
  { href: "/ideas", label: "Ideas", icon: "💡" },
  { href: "/inspiration", label: "Inspire", icon: "✨" },
  { href: "/history", label: "History", icon: "🗂️" },
];

export function MobileTabBar({ hideOnSplash = false }: { hideOnSplash?: boolean }) {
  const pathname = usePathname();

  // Pre-launch the front page is the splash — no tabs leaking the room list.
  if (hideOnSplash && pathname === "/") return null;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-navy-deep/97 backdrop-blur-md sm:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="grid grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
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
      </div>
    </nav>
  );
}
