"use client";

import { useEffect, useRef, useState } from "react";
import { storyPath } from "@/lib/storySlug";
import type { NewsCategory } from "@/lib/types";

export const BOOKMARKS_LS_KEY = "di-bookmarks-v1";
export const PROFILE_HANDLE_LS_KEY = "di-profile-handle-v1";
export const BOOKMARKS_EVENT = "ni:bookmarks-changed";

let profileSyncStarted = false;

export function readLocalBookmarks(): string[] {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string" && x.length > 0);
  } catch {
    return [];
  }
}

export function writeLocalBookmarks(ids: string[]): void {
  const unique = [...new Set(ids)];
  try {
    window.localStorage.setItem(BOOKMARKS_LS_KEY, JSON.stringify(unique));
  } catch {
    // private browsing — ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(BOOKMARKS_EVENT, { detail: { count: unique.length, ids: unique } }),
    );
  }
}

export function readCachedProfileHandle(): string | null {
  try {
    const h = window.localStorage.getItem(PROFILE_HANDLE_LS_KEY)?.trim();
    return h || null;
  } catch {
    return null;
  }
}

export function writeCachedProfileHandle(handle: string | null): void {
  try {
    if (handle) window.localStorage.setItem(PROFILE_HANDLE_LS_KEY, handle);
    else window.localStorage.removeItem(PROFILE_HANDLE_LS_KEY);
  } catch {
    // ignore
  }
}

/** One-shot per page load hydration merging cloud-synced bookmarks into localStorage. */
export function ensureClientBookmarksHydrated(): void {
  if (typeof window === "undefined" || profileSyncStarted) return;
  profileSyncStarted = true;
  fetch("/api/profile", { cache: "no-store" })
    .then((res) =>
      res.ok
        ? (res.json() as Promise<{
            ok?: boolean;
            profile?: { handle?: string; bookmarks?: { storyId: string }[] } | null;
          }>)
        : null,
    )
    .then((data) => {
      if (!data?.ok || !data.profile) return;
      if (data.profile.handle) {
        writeCachedProfileHandle(data.profile.handle);
      }
      const serverIds = (data.profile.bookmarks ?? []).map((b) => b.storyId);
      if (serverIds.length > 0) {
        const merged = [...new Set([...serverIds, ...readLocalBookmarks()])];
        writeLocalBookmarks(merged);
      }
    })
    .catch(() => {
      // non-fatal
    });
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export type ActionVariant = "card" | "overlay" | "dark" | "paper";

function buttonClasses(variant: ActionVariant, active = false): string {
  if (variant === "overlay") {
    return active
      ? "border-gold/75 bg-gold/25 text-gold-soft backdrop-blur"
      : "border-white/25 bg-black/45 text-white/90 backdrop-blur hover:border-gold/60 hover:text-gold-soft";
  }
  if (variant === "dark") {
    return active
      ? "border-[#E4C78A]/80 bg-[#D6B16A]/20 text-[#E4C78A]"
      : "border-white/25 bg-white/10 text-white/85 hover:border-[#D6B16A]/60 hover:text-[#E4C78A]";
  }
  if (variant === "paper") {
    return active
      ? "border-[#B88B3D] bg-[#B88B3D]/15 text-[#7A591C]"
      : "border-[#C9BEA8] bg-[#F2ECE1] text-[#142033] hover:border-[#142033]";
  }
  // card (default light/theme surface)
  return active
    ? "border-gold/70 bg-gold/15 text-gold"
    : "border-rule bg-surface text-ink-soft hover:border-gold/60 hover:text-gold";
}

/**
 * Instant + cloud-synced bookmark toggle button.
 * Works on the very first click (persisted in localStorage and synced to
 * `/api/profile/bookmarks` in STORE_KV).
 */
export function BookmarkButton({
  storyId,
  variant = "card",
  showLabel = false,
}: {
  storyId: string;
  variant?: ActionVariant;
  showLabel?: boolean;
}) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ensureClientBookmarksHydrated();
    const sync = () => setSaved(readLocalBookmarks().includes(storyId));
    sync();
    window.addEventListener(BOOKMARKS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(BOOKMARKS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [storyId]);

  async function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    const next = !saved;
    setSaved(next);
    setBusy(true);

    const current = readLocalBookmarks();
    const updated = next
      ? [storyId, ...current.filter((id) => id !== storyId)]
      : current.filter((id) => id !== storyId);
    writeLocalBookmarks(updated);

    try {
      const res = await fetch("/api/profile/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, saved: next }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          saved?: boolean;
          handle?: string;
        };
        if (data.handle) writeCachedProfileHandle(data.handle);
        if (typeof data.saved === "boolean") setSaved(data.saved);
      }
    } catch {
      // keep local bookmark even if offline
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => void toggle(e)}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? "Remove bookmark" : "Bookmark story"}
      title={saved ? "Saved in your Reader Profile — click to remove" : "Save to your Reader Profile"}
      data-testid="bookmark-story-btn"
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border font-semibold transition disabled:opacity-60 ${
        showLabel ? "px-3 py-2 text-xs" : "px-2 py-1.5 text-xs"
      } ${buttonClasses(variant, saved)}`}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M3.5 2.25h9a.75.75 0 0 1 .75.75v10.75L8 10.5l-5.25 3.25V3a.75.75 0 0 1 .75-.75Z" />
      </svg>
      {showLabel ? <span>{saved ? "Saved" : "Bookmark"}</span> : null}
    </button>
  );
}

/**
 * Multi-channel story share menu with profile referral attribution (`?ref=handle`),
 * native Web Share API, Copy Link / Copy Brief, X, LinkedIn, Reddit, Hacker News,
 * Bluesky, WhatsApp, Email, and Copy + Open for Digg (zero external script bloat).
 */
export function ShareStoryButton({
  storyId,
  title,
  summary,
  categories,
  variant = "card",
  showLabel = false,
}: {
  storyId: string;
  title: string;
  summary?: string;
  categories?: NewsCategory[];
  variant?: ActionVariant;
  showLabel?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Client-only capability probe (navigator.share does not exist during SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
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
  }, [open]);

  function getShareUrl(): string {
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://insights.navigatorslab.com";
    const handle = readCachedProfileHandle();
    const base = `${origin}${storyPath({ id: storyId, title, categories })}`;
    return handle ? `${base}?ref=${encodeURIComponent(handle)}` : base;
  }

  function pingShareMetric(): void {
    fetch("/api/profile/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "share", storyId }),
      keepalive: true,
    }).catch(() => {});
  }

  function flash(msg: string): void {
    setStatus(msg);
    window.setTimeout(() => setStatus(null), 2200);
  }

  async function handleCopyLink() {
    const url = getShareUrl();
    const ok = await copyText(url);
    pingShareMetric();
    flash(ok ? "Link copied!" : "Ready to share");
  }

  async function handleCopyBrief() {
    const url = getShareUrl();
    const snippet = summary ? `${title}\n\n${summary}\n\nRead brief: ${url}` : `${title}\n\n${url}`;
    const ok = await copyText(snippet);
    pingShareMetric();
    flash(ok ? "Brief + link copied!" : "Ready to share");
  }

  async function handleNativeShare() {
    const url = getShareUrl();
    try {
      await navigator.share({ title, text: summary || title, url });
      pingShareMetric();
      setOpen(false);
    } catch {
      // user cancelled native sheet
    }
  }

  async function handleDiggShare() {
    const url = getShareUrl();
    await copyText(`${title} — ${url}`);
    pingShareMetric();
    flash("Copied for Digg!");
    window.open("https://digg.com/", "_blank", "noopener,noreferrer");
  }

  function openExternal(url: string) {
    pingShareMetric();
    window.open(url, "_blank", "noopener,noreferrer");
    setOpen(false);
  }

  const opensUpward = variant === "card" || variant === "overlay";
  const shareUrl = open ? getShareUrl() : "";
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);
  const encodedBrief = encodeURIComponent(summary ? `${title} — ${summary}\n${shareUrl}` : `${title} ${shareUrl}`);

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Share story"
        title="Share story link & summary"
        data-testid="share-story-btn"
        className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border font-semibold transition ${
          showLabel ? "px-3 py-2 text-xs" : "px-2 py-1.5 text-xs"
        } ${buttonClasses(variant, open)}`}
      >
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="12" cy="3.5" r="1.75" />
          <circle cx="4" cy="8" r="1.75" />
          <circle cx="12" cy="12.5" r="1.75" />
          <path d="m5.55 7.1 4.9-2.7M5.55 8.9l4.9 2.7" />
        </svg>
        {showLabel ? <span>{status ?? "Share"}</span> : null}
      </button>

      {open ? (
        <div
          role="menu"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          className={`absolute right-0 z-40 w-60 rounded-md border border-rule bg-surface p-1.5 text-left text-ink shadow-xl ${
            opensUpward ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          <div className="flex items-center justify-between border-b border-rule px-2.5 py-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              Share dispatch
            </span>
            {status ? (
              <span className="text-[10.5px] font-semibold text-gold">{status}</span>
            ) : null}
          </div>

          <div className="mt-1 space-y-0.5 text-[12px]">
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopyLink()}
              className="flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 font-medium text-ink transition hover:bg-surface-2 hover:text-gold"
            >
              <span>🔗 Copy story link</span>
              <span className="text-[10px] text-muted">URL</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleCopyBrief()}
              className="flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 font-medium text-ink transition hover:bg-surface-2 hover:text-gold"
            >
              <span>📋 Copy summary + link</span>
              <span className="text-[10px] text-muted">Text</span>
            </button>
            {canNativeShare ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleNativeShare()}
                className="flex w-full items-center justify-between rounded-sm px-2.5 py-1.5 font-medium text-ink transition hover:bg-surface-2 hover:text-gold"
              >
                <span>📤 Device Share…</span>
                <span className="text-[10px] text-muted">OS</span>
              </button>
            ) : null}
          </div>

          <div className="my-1 border-t border-rule" />

          <div className="grid grid-cols-2 gap-0.5 text-[11.5px]">
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                openExternal(`https://x.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`)
              }
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              𝕏 Post on X
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                openExternal(
                  `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
                )
              }
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              in LinkedIn
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                openExternal(
                  `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
                )
              }
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              ↗ Reddit
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                openExternal(
                  `https://news.ycombinator.com/submitlink?u=${encodedUrl}&t=${encodedTitle}`,
                )
              }
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              Y Hacker News
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                openExternal(
                  `https://bsky.app/intent/compose?text=${encodeURIComponent(`${title} ${shareUrl}`)}`,
                )
              }
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              🦋 Bluesky
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleDiggShare()}
              className="rounded-sm px-2.5 py-1.5 text-left font-semibold text-[#1C66EB] transition hover:bg-surface-2"
              title="Copies headline + link and opens digg.com"
            >
              ▲ Copy for Digg
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => openExternal(`https://wa.me/?text=${encodedBrief}`)}
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              💬 WhatsApp
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                openExternal(`mailto:?subject=${encodedTitle}&body=${encodedBrief}`)
              }
              className="rounded-sm px-2.5 py-1.5 text-left font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              ✉ Email
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
