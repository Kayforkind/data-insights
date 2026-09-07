"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/**
 * The operator's key (visual plan: the nav's service entrance).
 *
 * Locked: a small brass lock linking to the sign-in page.
 * Unlocked: a lit gold key linking to the admin desk, with a sign-out that
 * clears the cookie and re-locks. Renders nothing until probed, so SSR
 * markup stays honest (no flash of the wrong state).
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
    return (
      <Link
        href="/admin/login"
        title="Operator sign-in — admin"
        aria-label="Admin sign-in"
        className="relative rounded-sm px-2 py-2 text-white/50 transition hover:text-gold"
      >
        <LockGlyph />
      </Link>
    );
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
        href="/admin/trends"
        title="Admin desk — session active"
        aria-label="Admin desk (signed in)"
        className="relative rounded-sm px-2 py-2 text-gold transition hover:text-gold-soft"
      >
        <KeyGlyph />
      </Link>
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

function LockGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden className="inline-block">
      <rect x="3" y="7" width="10" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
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
