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
        if (alive) setState(d.authenticated ? "open" : "locked");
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
    <span className="inline-flex items-center gap-0.5">
      {/* Staff-only rooms, visible only while the session is live. */}
      <Link
        href="/agents"
        title="The Engine Room — agent roster (staff only)"
        className="hidden rounded-sm px-3 py-2 text-[13px] text-gold transition hover:text-gold-soft sm:inline-block"
      >
        Agents
      </Link>
      <Link
        href="/admin/subscribers"
        title="Registered readers & CSV export (staff only)"
        className="hidden rounded-sm px-3 py-2 text-[13px] text-gold transition hover:text-gold-soft sm:inline-block"
      >
        Subscribers
      </Link>
      <Link
        href="/admin/trends"
        title="Admin desk — session active"
        aria-label="Admin desk (signed in)"
        className="relative rounded-sm px-2 py-2 text-gold transition hover:text-gold-soft"
      >
        <KeyGlyph />
      </Link>
      <RefreshButton compact />
      <button
        onClick={signOut}
        title="Sign out of admin"
        aria-label="Sign out of admin"
        className="rounded-sm px-1.5 py-2 text-[11px] font-medium text-white/40 transition hover:text-white"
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
