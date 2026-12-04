"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RefreshButton } from "@/components/portal/RefreshButton";

/**
 * The operator's key (visual plan: the nav's service entrance).
 *
 * Signed in: a lit gold key linking to the admin desk, with a sign-out that
 * clears the cookie and re-locks. Signed out: nothing at all — the badge used
 * to show a brass lock pointing at /admin/login on every public page, which
 * made "how do I get into this thing" a question the front page asked before
 * it had explained what it was. Operators navigate to /admin/login directly;
 * the lock glyph stays for that route's own nav, not the reader's.
 *
 * Renders nothing until probed, so SSR markup stays honest (no flash of the
 * wrong state).
 */
export function AdminNavBadge() {
  const [state, setState] = useState<"unknown" | "locked" | "open">("unknown");
  const router = useRouter();

  useEffect(() => {
    let alive = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ authenticated: boolean }>)
      .then((d) => {
        if (alive) {
          setState(d.authenticated ? "open" : "locked");
          if (d.authenticated) {
            window.dispatchEvent(new CustomEvent("ni:admin-open"));
          }
        }
      })
      .catch(() => {
        if (alive) setState("locked");
      });
    return () => {
      alive = false;
    };
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/admin/login", { method: "DELETE" });
    } finally {
      setState("locked");
      router.refresh();
    }
  }, [router]);

  if (state === "unknown") {
    return <span aria-hidden className="inline-block h-[18px] w-[18px] opacity-0" />;
  }

  if (state === "locked") {
    return null;
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <Link
        href="/admin/manager"
        title="Site Manager & Executive Insights — Live Traffic, Funnel, AdSense & KPIs"
        aria-label="Site Manager insights (signed in)"
        className="inline-flex items-center gap-1.5 rounded-sm border border-gold/55 bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold transition hover:bg-gold/25"
      >
        <KeyGlyph />
        <span className="hidden sm:inline">Manager</span>
      </Link>
      <Link
        href="/admin"
        title="Operator Desk Hub — Subscribers, Trends Admin, AdSense & Controls"
        aria-label="Admin hub (signed in)"
        className="hidden items-center rounded-sm border border-white/15 px-2 py-1 text-xs font-medium text-white/75 transition hover:border-gold/45 hover:text-gold sm:inline-flex"
      >
        Admin
      </Link>
      <RefreshButton compact />
      <button
        onClick={signOut}
        title="Sign out of admin"
        aria-label="Sign out of admin"
        className="rounded-sm px-1.5 py-1.5 text-[11px] font-medium text-white/45 transition hover:text-white"
      >
        ⏻
      </button>
    </span>
  );
}

function KeyGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden className="inline-block">
      <circle cx="5.5" cy="10.5" r="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 8l5.5-5.5M11 5l2 2M13 3l1.5 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
