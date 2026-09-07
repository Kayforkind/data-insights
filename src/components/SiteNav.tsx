"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { RefreshButton } from "@/components/portal/RefreshButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AdminNavBadge } from "@/components/admin/AdminNavBadge";

/**
 * The building directory (visual plan Phase 1 — the shell).
 *
 * Every entry is a room of the institute; the room you are standing in has
 * its lamp lit — gold text over a small brass lamp dot — and carries
 * aria-current so assistive tech agrees with the eye. Each link's tooltip
 * names the room, so the directory quietly teaches the building's map.
 */
export function SiteNav() {
  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-navy-deep/95 text-white backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="group flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center border border-gold/70 text-sm font-semibold text-gold transition group-hover:bg-gold group-hover:text-navy-deep">
            NI
          </span>
          <span className="font-serif-display text-xl font-semibold tracking-tight">
            Navigators<span className="text-gold">Insights</span>
          </span>
        </Link>
        <div className="hidden items-center gap-1 text-sm lg:flex">
          <NavLink href="/" label="Home" room="The Atrium" />
          <NavLink href="/trends" label="Trends" room="The Observatory" />
          <NavLink href="/report" label="Daily" room="The Briefing Room" />
          <NavLink href="/weekly" label="Weekly" room="The Briefing Room" />
          <NavLink href="/ideas" label="Ideas" room="The Workshop" />
          <NavLink href="/inspiration" label="Inspiration" room="The Hall of Fame" />
          <NavLink href="/search" label="Search" room="The Catalog" />
          <NavLink href="/command-center" label="Command" room="The Control Room" />
          <NavLink href="/history" label="History" room="The Archive" />
          <NavLink href="/atrium#desks" label="Desks" room="The Atrium" neverActive />
          <AdminNavBadge />
          <ThemeToggle />
          <RefreshButton compact />
        </div>
        <div className="hidden items-center gap-2 sm:flex lg:hidden">
          <NavLink href="/" label="Home" room="The Atrium" />
          <NavLink href="/trends" label="Trends" room="The Observatory" />
          <NavLink href="/ideas" label="Ideas" room="The Workshop" />
          <NavLink href="/inspiration" label="Inspiration" room="The Hall of Fame" />
          <NavLink href="/search" label="Search" room="The Catalog" />
          <AdminNavBadge />
          <ThemeToggle />
          <RefreshButton compact />
        </div>
        <div className="flex items-center gap-2 sm:hidden">
          <AdminNavBadge />
          <ThemeToggle />
          <RefreshButton compact />
        </div>
      </div>
    </nav>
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
        "relative rounded-sm px-3 py-2 transition",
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
