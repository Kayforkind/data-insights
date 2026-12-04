"use client";

import { useEffect, useState } from "react";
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
 * The building directory (visual plan Phase 1 — the shell).
 *
 * Every entry is a room of the institute; the room you are standing in has
 * its lamp lit — gold text over a small brass lamp dot — and carries
 * aria-current so assistive tech agrees with the eye. Each link's tooltip
 * names the room, so the directory quietly teaches the building's map.
 *
 * `showInspiration` comes from the server (SiteNavServer): the Hall of Fame is
 * a room only once it holds dossiers.
 */
export function SiteNav({ showInspiration = false }: { showInspiration?: boolean }) {
  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-navy-deep/95 text-white backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 py-3.5 sm:px-8 sm:py-4">
        <Link href="/" className="group flex min-w-0 items-center gap-2 sm:gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center border border-gold/70 text-sm font-semibold text-gold transition group-hover:bg-gold group-hover:text-navy-deep">
            NI
          </span>
          <span className="truncate font-serif-display text-lg font-semibold tracking-tight sm:text-xl">
            Navigators<span className="text-gold">Insights</span>
          </span>
        </Link>
        <div className="hidden items-center gap-1 text-sm lg:flex">
          <NavLink href="/" label="Home" room="The Atrium" />
          <NavLink href="/trends" label="Trends" room="The Observatory" />
          <NavLink href="/report" label="Daily" room="The Briefing Room" />
          <NavLink href="/weekly" label="Weekly" room="The Briefing Room" />
          <NavLink href="/ideas" label="Ideas" room="The Workshop" />
          <NavLink href="/launch" label="Launch" room="Launch Your Product" />
          {showInspiration ? (
            <NavLink href="/inspiration" label="Inspiration" room="The Hall of Fame" />
          ) : null}
          <NavLink href="/search" label="Search" room="The Catalog" />
          <NavLink href="/command-center" label="Command" room="The Control Room" />
          <NavLink href="/history" label="History" room="The Archive" />
          <NavLink href="/atrium#desks" label="Desks" room="The Atrium" neverActive />
          <AdminNavBadge />
          <ProfileNavPill />
          <JoinFreeButton />
          <ThemeToggle />
          <ReloadRoomButton />
        </div>
        <div className="hidden items-center gap-2 sm:flex lg:hidden">
          <NavLink href="/" label="Home" room="The Atrium" />
          <NavLink href="/trends" label="Trends" room="The Observatory" />
          <NavLink href="/ideas" label="Ideas" room="The Workshop" />
          <NavLink href="/launch" label="Launch" room="Launch Your Product" />
          {showInspiration ? (
            <NavLink href="/inspiration" label="Inspiration" room="The Hall of Fame" />
          ) : null}
          <NavLink href="/search" label="Search" room="The Catalog" />
          <AdminNavBadge />
          <ProfileNavPill />
          <JoinFreeButton />
          <ThemeToggle />
          <ReloadRoomButton />
        </div>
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

/** Live Saved Bookmarks & Reader Profile pill linking to /profile. */
function ProfileNavPill({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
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
  neverActive = false,
}: {
  href: string;
  label: string;
  room: string;
  neverActive?: boolean;
}) {
  const pathname = usePathname();
  const active =
    !neverActive && (href === "/" ? pathname === "/" : pathname.startsWith(href));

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
