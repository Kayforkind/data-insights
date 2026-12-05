"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminNavBadge } from "@/components/admin/AdminNavBadge";
import {
  BOOKMARKS_EVENT,
  ensureClientBookmarksHydrated,
  readLocalBookmarks,
} from "@/components/story/StoryActions";

/**
 * Clean, structured one-stop navigation bar:
 *  - Primary destinations (Home, Categories, Trends, Analytics, Ideas, Creators, Briefings, Launch)
 *  - Contextual `More ▾` dropdown for Search, Weekly, Archive, Sources,
 *    Hall of Fame, Telemetry, Methodology, About so the header stays balanced
 */
export function SiteNav({ showInspiration = false }: { showInspiration?: boolean }) {
  return (
    <nav
      aria-label="Main navigation"
      className="sticky top-0 z-50 border-b border-white/10 bg-navy-deep/95 text-white backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3.5 sm:px-8 sm:py-4">
        <Link href="/" className="group flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-gold/70 text-sm font-semibold text-gold transition group-hover:bg-gold group-hover:text-navy-deep">
            NI
          </span>
          <span className="truncate font-serif-display text-lg font-semibold tracking-tight sm:text-xl">
            Navigators<span className="text-gold">Insights</span>
          </span>
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-0.5 text-[13px] lg:flex">
          <NavLink href="/" label="Home" room="Front Page" />
          <NavLink
            href="/categories"
            label="Categories"
            room="All Categories & Stories"
            activePrefixes={["/categories", "/category/", "/story/"]}
          />
          <NavLink href="/trends" label="Trends" room="Live Story-Driven Trends" />
          <NavLink
            href="/health"
            label="Health & Mind"
            room="Health, Symptoms & Performance Atlas"
            activePrefixes={["/health"]}
          />
          <NavLink href="/analytics" label="Analytics" room="Data Analytics & Money Flows" />
          <NavLink href="/ideas" label="Ideas" room="Business & Startup Ideas" />
          <NavLink href="/creators" label="Creators" room="Content Creator Studio" />
          <NavLink
            href="/report"
            label="Briefings"
            room="Daily & Weekly Briefings"
            activePrefixes={["/report", "/weekly"]}
          />
          <NavLink href="/launch" label="Launch" room="Launch Your Product" />
          <MoreNavDropdown showInspiration={showInspiration} />
          <span aria-hidden className="mx-1 h-4 w-px bg-white/15" />
          <AdminNavBadge />
          <ProfileNavPill />
          <JoinFreeButton />
          <ThemeToggle />
          <ReloadRoomButton />
        </div>

        {/* Tablet */}
        <div className="hidden items-center gap-1.5 text-sm sm:flex lg:hidden">
          <NavLink href="/" label="Home" room="Front Page" />
          <NavLink
            href="/categories"
            label="Categories"
            room="All Categories"
            activePrefixes={["/categories", "/category/", "/story/"]}
          />
          <NavLink href="/trends" label="Trends" room="Live Trends" />
          <NavLink
            href="/health"
            label="Health"
            room="Health, Symptoms & Performance Atlas"
            activePrefixes={["/health"]}
          />
          <NavLink href="/analytics" label="Analytics" room="Data & Money Flows" />
          <NavLink href="/ideas" label="Ideas" room="Idea Engine" />
          <NavLink href="/creators" label="Creators" room="Creator Studio" />
          <MoreNavDropdown showInspiration={showInspiration} />
          <AdminNavBadge />
          <ProfileNavPill compact />
          <JoinFreeButton />
          <ThemeToggle />
          <ReloadRoomButton />
        </div>

        {/* Mobile */}
        <div className="flex shrink-0 items-center gap-2 sm:hidden">
          <AdminNavBadge />
          <ProfileNavPill compact />
          <JoinFreeButton compactMobile />
          <ThemeToggle />
          <ReloadRoomButton />
        </div>
      </div>
    </nav>
  );
}

function MoreNavDropdown({ showInspiration }: { showInspiration: boolean }) {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const items = [
    { href: "/health", label: "Health & Mind Atlas", desc: "Symptom decoder, viral Shorts audit & leadership" },
    { href: "/search", label: "Search Stories", desc: "Search across every desk & topic" },
    { href: "/weekly", label: "Weekly Digest", desc: "7-day executive synthesis" },
    { href: "/history", label: "Full Archive", desc: "Zero-roll-off historical vault" },
    { href: "/sources", label: "Sources", desc: "Multiple global, gov, financial & R&D feeds" },
    ...(showInspiration
      ? [{ href: "/inspiration", label: "Hall of Fame", desc: "Founder & builder dossiers" }]
      : []),
    { href: "/command-center", label: "System Telemetry", desc: "Pipeline & ingest status" },
    { href: "/methodology", label: "Methodology", desc: "How signals are ranked" },
    { href: "/about", label: "About", desc: "NavigatorsLab mission" },
  ];

  const anyActive = items.some((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2.5 py-2 transition ${
          open || anyActive
            ? "bg-white/10 text-gold"
            : "text-white/65 hover:bg-white/10 hover:text-gold"
        }`}
      >
        <span>More</span>
        <span aria-hidden className="text-[10px] opacity-80">
          ▾
        </span>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-60 rounded-md border border-white/15 bg-navy-deep p-1.5 text-left text-white shadow-2xl"
        >
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={`block rounded-sm px-3 py-2 transition ${
                  active ? "bg-gold/15 text-gold" : "hover:bg-white/10"
                }`}
              >
                <span className="block text-xs font-semibold">{item.label}</span>
                <span className="block text-[10.5px] text-white/55">{item.desc}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/** Live Saved Bookmarks & Reader Profile pill linking to /profile. */
function ProfileNavPill({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname() || "/";
  const [count, setCount] = useState(0);

  useEffect(() => {
    ensureClientBookmarksHydrated();
    const sync = () => setCount(readLocalBookmarks().length);
    sync();
    window.addEventListener(BOOKMARKS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BOOKMARKS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const active = pathname === "/profile" || pathname.startsWith("/profile/");
  return (
    <Link
      href="/profile"
      title="Your Reader Profile & Saved Bookmarks"
      aria-label={`Reader Profile and ${count} saved bookmarks`}
      aria-current={active ? "page" : undefined}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-semibold transition ${
        active
          ? "border-gold bg-gold/20 text-gold"
          : "border-white/20 bg-white/5 text-white/85 hover:border-gold/70 hover:text-gold"
      }`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 16 16"
        fill={count > 0 ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M3.5 2.25h9a.75.75 0 0 1 .75.75v10.75L8 10.5l-5.25 3.25V3a.75.75 0 0 1 .75-.75Z" />
      </svg>
      {compact ? null : <span>Profile</span>}
      {count > 0 ? (
        <span className="tnum rounded-full bg-gold/25 px-1.5 py-0.5 text-[10px] leading-none text-gold-soft">
          {count}
        </span>
      ) : null}
    </Link>
  );
}

/** Voluntary registration button shown only until the reader registers (`ni_reader=1`). */
function JoinFreeButton({ compactMobile = false }: { compactMobile?: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const checkUnlocked = () => {
      try {
        if (document.cookie.split(";").some((c) => c.trim() === "ni_reader=1")) return true;
        if (window.localStorage.getItem("ni_reader_v1") === "1") return true;
      } catch {
        // ignore
      }
      return false;
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(!checkUnlocked());
    const onUnlocked = () => setVisible(false);
    window.addEventListener("ni:unlocked", onUnlocked);
    window.addEventListener("ni:admin-open", onUnlocked);
    return () => {
      window.removeEventListener("ni:unlocked", onUnlocked);
      window.removeEventListener("ni:admin-open", onUnlocked);
    };
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent("ni:open-gate"))}
      className="gold-gradient shrink-0 rounded-sm px-2.5 py-1.5 text-xs font-semibold text-navy-deep transition hover:brightness-105"
    >
      {compactMobile ? "Join" : "Join free"}
    </button>
  );
}

/** Public view refresh: reloads server components cleanly without hitting admin POST /api/refresh. */
function ReloadRoomButton() {
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);

  const onReload = () => {
    setSpinning(true);
    router.refresh();
    window.setTimeout(() => setSpinning(false), 500);
  };

  return (
    <button
      type="button"
      onClick={onReload}
      title="Reload latest published data"
      aria-label="Reload latest published data"
      className="inline-flex items-center justify-center rounded-sm border border-gold/40 p-1.5 text-xs font-medium text-gold transition hover:bg-gold hover:text-navy-deep"
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
        className={`shrink-0 ${spinning ? "animate-spin" : ""}`}
      >
        <path
          d="M13.5 8a5.5 5.5 0 1 1-1.35-3.6M13.5 2.5v2.75H10.75"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function NavLink({
  href,
  label,
  room,
  activePrefixes,
  neverActive = false,
}: {
  href: string;
  label: string;
  room: string;
  activePrefixes?: string[];
  neverActive?: boolean;
}) {
  const pathname = usePathname() || "/";
  const active =
    !neverActive &&
    (activePrefixes
      ? activePrefixes.some((p) => pathname === p || pathname.startsWith(p))
      : href === "/"
        ? pathname === "/"
        : pathname.startsWith(href));

  return (
    <Link
      href={href}
      title={`${room} — ${label}`}
      aria-current={active ? "page" : undefined}
      style={{ transitionDuration: "var(--dur-control)" }}
      className={[
        "relative whitespace-nowrap rounded-sm px-2.5 py-2 transition",
        active
          ? "bg-white/5 text-gold"
          : "text-white/65 hover:bg-white/10 hover:text-gold",
      ].join(" ")}
    >
      {active ? <span aria-hidden className="lamp-mark" /> : null}
      {label}
    </Link>
  );
}
