"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BOOKMARKS_EVENT,
  ShareStoryButton,
  readLocalBookmarks,
  writeCachedProfileHandle,
  writeLocalBookmarks,
} from "@/components/story/StoryActions";
import type { ClientReaderProfile, SavedBookmark } from "@/lib/readerProfiles";
import type { IcpTag } from "@/lib/subscribers";

const AVATAR_COLORS = [
  "#1C66EB",
  "#B88B3D",
  "#0D7C66",
  "#7C3AED",
  "#DC2626",
  "#0891B2",
] as const;

const DESK_TAGS: readonly IcpTag[] = [
  "AI infrastructure",
  "Funding & M&A",
  "Security",
  "Policy & regulation",
  "Consumer tech",
  "Climate & deep tech",
  "Developer tooling",
  "Bio & health",
];

export interface ProfileStoryCardData {
  id: string;
  title: string;
  url: string;
  sourceLabel: string;
  desk: string;
  deskColor: string;
  publishedAt: number;
  summary: string;
  views: number;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (name[0] ?? "R").toUpperCase();
}

function formatDate(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return "—";
  try {
    return new Date(ms).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = value;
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

export function ProfileWorkspace({
  initialProfile,
  storiesById,
}: {
  initialProfile: ClientReaderProfile | null;
  storiesById: Record<string, ProfileStoryCardData>;
}) {
  const [profile, setProfile] = useState<ClientReaderProfile | null>(initialProfile);
  const [tab, setTab] = useState<"bookmarks" | "profile">("bookmarks");

  // Bookmarks state (server bookmarks + local guest bookmarks merged cleanly)
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(initialProfile?.bookmarks ?? []);
  const [search, setSearch] = useState("");
  const [deskFilter, setDeskFilter] = useState<string>("ALL");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const b of initialProfile?.bookmarks ?? []) {
      if (b.note) init[b.storyId] = b.note;
    }
    return init;
  });
  const [noteSavedId, setNoteSavedId] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  // Profile form state
  const [name, setName] = useState(initialProfile?.name && initialProfile.name !== "Reader" ? initialProfile.name : "");
  const [email, setEmail] = useState(initialProfile?.email ?? "");
  const [bio, setBio] = useState(initialProfile?.bio ?? "");
  const [location, setLocation] = useState(initialProfile?.location ?? "");
  const [avatarColor, setAvatarColor] = useState<string>(
    initialProfile?.avatarColor ?? AVATAR_COLORS[0],
  );
  const [tags, setTags] = useState<IcpTag[]>(initialProfile?.tags ?? []);
  const [publicProfile, setPublicProfile] = useState<boolean>(
    initialProfile?.publicProfile ?? true,
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null,
  );

  // Merge any local guest bookmarks into view on mount and sync handle cache.
  useEffect(() => {
    if (profile?.handle) writeCachedProfileHandle(profile.handle);
    const localIds = readLocalBookmarks();
    const serverIds = (profile?.bookmarks ?? []).map((b) => b.storyId);
    const mergedIds = [...new Set([...serverIds, ...localIds])];
    if (mergedIds.length > 0 && mergedIds.length !== localIds.length) {
      writeLocalBookmarks(mergedIds);
    }
    // Hydrate guest-only bookmarks into the displayed list.
    if (localIds.length > 0) {
      const existingSet = new Set(serverIds);
      const guestExtras: SavedBookmark[] = localIds
        .filter((id) => !existingSet.has(id))
        .map((storyId) => ({ storyId, savedAt: 0 }));
      if (guestExtras.length > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setBookmarks((cur) => {
          const curSet = new Set(cur.map((b) => b.storyId));
          return [...cur, ...guestExtras.filter((g) => !curSet.has(g.storyId))];
        });
      }
    }

    const onBookmarksChanged = () => {
      const latestIds = new Set(readLocalBookmarks());
      setBookmarks((cur) => {
        const kept = cur.filter((b) => latestIds.has(b.storyId));
        const keptSet = new Set(kept.map((b) => b.storyId));
        const added = [...latestIds]
          .filter((id) => !keptSet.has(id))
          .map((storyId) => ({ storyId, savedAt: 0 }));
        return [...added, ...kept];
      });
    };
    window.addEventListener(BOOKMARKS_EVENT, onBookmarksChanged);
    return () => window.removeEventListener(BOOKMARKS_EVENT, onBookmarksChanged);
  }, [profile]);

  const resolvedBookmarks = useMemo(() => {
    return bookmarks.map((b) => ({
      bookmark: b,
      story: storiesById[b.storyId] ?? null,
    }));
  }, [bookmarks, storiesById]);

  const availableDesks = useMemo(() => {
    const desks = new Set<string>();
    for (const row of resolvedBookmarks) {
      if (row.story?.desk) desks.add(row.story.desk);
    }
    return [...desks].sort();
  }, [resolvedBookmarks]);

  const filteredBookmarks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resolvedBookmarks.filter(({ bookmark, story }) => {
      if (deskFilter !== "ALL" && story?.desk !== deskFilter) return false;
      if (!q) return true;
      const hay = [
        bookmark.storyId,
        bookmark.note ?? "",
        story?.title ?? "",
        story?.summary ?? "",
        story?.desk ?? "",
        story?.sourceLabel ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [resolvedBookmarks, deskFilter, search]);

  async function removeBookmark(storyId: string) {
    const next = bookmarks.filter((b) => b.storyId !== storyId);
    setBookmarks(next);
    writeLocalBookmarks(next.map((b) => b.storyId));
    try {
      await fetch("/api/profile/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, saved: false }),
      });
    } catch {
      // keep optimistic removal
    }
  }

  async function saveNote(storyId: string) {
    const note = (noteDrafts[storyId] ?? "").trim();
    setBookmarks((cur) =>
      cur.map((b) => (b.storyId === storyId ? { ...b, note: note || undefined } : b)),
    );
    try {
      const res = await fetch("/api/profile/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyId, saved: true, note }),
      });
      if (res.ok) {
        setNoteSavedId(storyId);
        window.setTimeout(() => setNoteSavedId((cur) => (cur === storyId ? null : cur)), 1800);
      }
    } catch {
      // ignore network failure
    }
  }

  function toggleTag(tag: IcpTag) {
    setTags((cur) => (cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag]));
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (savingProfile) return;
    setProfileMessage(null);
    setSavingProfile(true);
    try {
      const mergeBookmarks = [...new Set([...readLocalBookmarks(), ...bookmarks.map((b) => b.storyId)])];
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email: email || undefined,
          bio,
          location,
          avatarColor,
          tags,
          publicProfile,
          mergeBookmarks,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        profile?: ClientReaderProfile;
      };
      if (!res.ok || !data.ok || !data.profile) {
        setProfileMessage({
          kind: "err",
          text: data.error ?? "Could not save your profile — check your name or email.",
        });
        return;
      }
      setProfile(data.profile);
      setBookmarks(data.profile.bookmarks);
      writeLocalBookmarks(data.profile.bookmarks.map((b) => b.storyId));
      writeCachedProfileHandle(data.profile.handle);
      if (data.profile.email) {
        try {
          window.localStorage.setItem("ni_reader_v1", "1");
          window.dispatchEvent(new CustomEvent("ni:unlocked"));
        } catch {
          // ignore
        }
      }
      setProfileMessage({
        kind: "ok",
        text: `Profile synced as @${data.profile.handle} (${data.profile.bookmarks.length} saved stories).`,
      });
    } catch {
      setProfileMessage({ kind: "err", text: "Network error — please try again." });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/profile", { method: "DELETE" }).catch(() => {});
    setProfile(null);
    writeCachedProfileHandle(null);
    setProfileMessage({
      kind: "ok",
      text: "Signed out on this browser. Sign back in anytime with your email to restore cloud bookmarks.",
    });
  }

  async function handleExportMarkdown() {
    const lines = [
      `# ${profile?.name || "My"} Reading List — Navigators Insights`,
      profile?.handle && profile.publicProfile
        ? `Public profile: https://insights.navigatorslab.com/readers/${profile.handle}`
        : "",
      "",
      ...resolvedBookmarks.map(({ bookmark, story }, i) => {
        const title = story?.title ?? `Story ${bookmark.storyId}`;
        const url = `https://insights.navigatorslab.com/story/${bookmark.storyId}`;
        const noteLine = bookmark.note ? `\n  Note: ${bookmark.note}` : "";
        return `${i + 1}. **${title}** (${story?.desk ?? "Signal"}) — ${url}${noteLine}`;
      }),
    ].filter((l, idx) => idx !== 1 || l.length > 0);
    const ok = await copyText(lines.join("\n"));
    setExportStatus(ok ? "Copied Markdown list!" : "Export ready");
    window.setTimeout(() => setExportStatus(null), 2200);
  }

  async function handleCopyPublicLink() {
    if (!profile?.handle) return;
    const url = `${window.location.origin}/readers/${profile.handle}`;
    const ok = await copyText(url);
    setExportStatus(ok ? "Public profile URL copied!" : url);
    window.setTimeout(() => setExportStatus(null), 2200);
  }

  const displayName = profile?.name && profile.name !== "Reader" ? profile.name : name || "Reader";

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8" data-testid="profile-workspace">
      {/* Header Banner */}
      <section className="overflow-hidden rounded-md border border-rule bg-surface shadow-sm">
        <div className="hero-grid px-6 py-7 text-white sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-white/30 text-xl font-bold text-white shadow-md"
                style={{ backgroundColor: profile?.avatarColor || avatarColor }}
              >
                {initialsOf(displayName)}
              </span>
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold-soft">
                  Reader Workspace · Bookmarks &amp; Sharing
                </div>
                <h1 className="mt-1 font-serif-display text-2xl font-semibold sm:text-3xl">
                  {displayName}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/75">
                  {profile?.handle ? (
                    <span className="font-mono text-gold-soft">@{profile.handle}</span>
                  ) : (
                    <span>Guest session — add your name &amp; email below to sync across devices</span>
                  )}
                  {profile?.location ? <span>· {profile.location}</span> : null}
                  {profile?.createdAt ? (
                    <span>· Member since {formatDate(profile.createdAt)}</span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {profile?.handle && profile.publicProfile ? (
                <>
                  <Link
                    href={`/readers/${profile.handle}`}
                    className="rounded-sm border border-gold/60 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold-soft transition hover:bg-gold hover:text-navy-deep"
                  >
                    View Public Profile ↗
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleCopyPublicLink()}
                    className="rounded-sm border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:border-gold"
                  >
                    Share Reading List
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {/* Stats Strip */}
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/15 pt-4 sm:max-w-lg">
            <div>
              <div className="tnum font-serif-display text-2xl font-semibold text-white">
                {bookmarks.length}
              </div>
              <div className="text-[10.5px] uppercase tracking-[0.14em] text-white/65">
                Saved Stories
              </div>
            </div>
            <div>
              <div className="tnum font-serif-display text-2xl font-semibold text-white">
                {profile?.sharedCount ?? 0}
              </div>
              <div className="text-[10.5px] uppercase tracking-[0.14em] text-white/65">
                Stories Shared
              </div>
            </div>
            <div>
              <div className="tnum font-serif-display text-2xl font-semibold text-white">
                {tags.length}
              </div>
              <div className="text-[10.5px] uppercase tracking-[0.14em] text-white/65">
                Followed Desks
              </div>
            </div>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule bg-surface-2/60 px-6 py-3 sm:px-8">
          <div className="flex items-center gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "bookmarks"}
              onClick={() => setTab("bookmarks")}
              className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === "bookmarks"
                  ? "bg-navy-deep text-gold"
                  : "text-ink-soft hover:bg-surface hover:text-ink"
              }`}
            >
              🔖 Saved Bookmarks ({bookmarks.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "profile"}
              onClick={() => setTab("profile")}
              className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold transition ${
                tab === "profile"
                  ? "bg-navy-deep text-gold"
                  : "text-ink-soft hover:bg-surface hover:text-ink"
              }`}
            >
              👤 Profile &amp; Sync Settings
            </button>
          </div>

          {exportStatus ? (
            <span className="text-xs font-semibold text-gold">{exportStatus}</span>
          ) : (
            <button
              type="button"
              onClick={() => void handleExportMarkdown()}
              disabled={bookmarks.length === 0}
              className="rounded-sm border border-rule bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition hover:border-gold hover:text-gold disabled:opacity-45"
            >
              ⧉ Copy Reading List (Markdown)
            </button>
          )}
        </div>
      </section>

      {/* TAB 1: SAVED BOOKMARKS */}
      {tab === "bookmarks" ? (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved headlines, notes, or desks…"
              className="w-full rounded-sm border border-rule bg-surface px-3.5 py-2 text-sm text-ink placeholder:text-muted focus:border-gold focus:outline-none sm:max-w-sm"
            />
            {availableDesks.length > 1 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeskFilter("ALL")}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                    deskFilter === "ALL"
                      ? "border-gold bg-gold/15 text-gold"
                      : "border-rule text-ink-soft hover:border-gold/60"
                  }`}
                >
                  All ({bookmarks.length})
                </button>
                {availableDesks.map((desk) => (
                  <button
                    key={desk}
                    type="button"
                    onClick={() => setDeskFilter(desk)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      deskFilter === desk
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-rule text-ink-soft hover:border-gold/60"
                    }`}
                  >
                    {desk}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {filteredBookmarks.length === 0 ? (
            <div className="mt-6 rounded-md border border-dashed border-rule bg-surface p-10 text-center">
              <div className="text-2xl">🔖</div>
              <h2 className="mt-2 font-serif-display text-xl font-semibold text-ink">
                {bookmarks.length === 0 ? "No bookmarked stories yet" : "No bookmarks match that filter"}
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
                {bookmarks.length === 0
                  ? "Tap the Bookmark icon on any story card or dossier to save it here with private notes and instant multi-channel sharing."
                  : "Try clearing your search query or switching back to All desks."}
              </p>
              <Link
                href="/"
                className="gold-gradient mt-5 inline-flex items-center gap-1.5 rounded-sm px-4 py-2 text-xs font-semibold text-navy-deep"
              >
                Explore today&apos;s signals →
              </Link>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {filteredBookmarks.map(({ bookmark, story }) => (
                <article
                  key={bookmark.storyId}
                  className="paper-card flex flex-col justify-between p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        {story ? (
                          <span
                            className="rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white"
                            style={{ backgroundColor: story.deskColor }}
                          >
                            {story.desk}
                          </span>
                        ) : null}
                        <span className="text-muted">
                          {story?.sourceLabel ?? "Archived dispatch"}
                        </span>
                      </div>
                      {story ? (
                        <span className="tnum text-[11px] text-muted">
                          {story.views.toLocaleString("en-US")}{" "}
                          {story.views === 1 ? "view" : "views"}
                        </span>
                      ) : null}
                    </div>

                    <h2 className="mt-2.5 font-serif-display text-lg font-semibold leading-snug text-ink">
                      <Link
                        href={`/story/${bookmark.storyId}`}
                        className="transition hover:text-indigo"
                      >
                        {story?.title ?? `Story ${bookmark.storyId}`}
                      </Link>
                    </h2>

                    {story?.summary ? (
                      <p className="mt-2 line-clamp-2 text-[13px] leading-5 text-ink-soft">
                        {story.summary}
                      </p>
                    ) : null}

                    {/* Personal Reader Note */}
                    <div className="mt-3.5">
                      <label
                        htmlFor={`note-${bookmark.storyId}`}
                        className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted"
                      >
                        Personal note (optional)
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          id={`note-${bookmark.storyId}`}
                          type="text"
                          maxLength={280}
                          value={noteDrafts[bookmark.storyId] ?? bookmark.note ?? ""}
                          onChange={(e) =>
                            setNoteDrafts((cur) => ({
                              ...cur,
                              [bookmark.storyId]: e.target.value,
                            }))
                          }
                          placeholder="Add why this signal matters to your team…"
                          className="min-w-0 flex-1 rounded-sm border border-rule bg-background px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-gold focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void saveNote(bookmark.storyId)}
                          className="shrink-0 rounded-sm border border-rule bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft transition hover:border-gold hover:text-gold"
                        >
                          {noteSavedId === bookmark.storyId ? "✓ Saved" : "Save"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
                    <Link
                      href={`/story/${bookmark.storyId}`}
                      className="text-xs font-semibold text-indigo hover:text-gold"
                    >
                      Open full dossier →
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <ShareStoryButton
                        storyId={bookmark.storyId}
                        title={story?.title ?? bookmark.storyId}
                        summary={story?.summary}
                        variant="card"
                        showLabel
                      />
                      <button
                        type="button"
                        onClick={() => void removeBookmark(bookmark.storyId)}
                        className="rounded-sm border border-rule px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-rose-400 hover:text-rose-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* TAB 2: PROFILE & CROSS-DEVICE SYNC */
        <section className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <form onSubmit={handleSaveProfile} className="paper-card space-y-4 p-6">
            <div>
              <h2 className="font-serif-display text-xl font-semibold text-ink">
                Your Reader Profile &amp; Cloud Sync
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Save your profile to sync bookmarks across browsers and unlock referral-attributed
                story sharing (`?ref=@handle`). Enter an email you previously used to restore your
                existing bookmarks.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
                >
                  Display name *
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full rounded-sm border border-rule bg-background px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-email"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
                >
                  Email (sync across devices)
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="mt-1.5 w-full rounded-sm border border-rule bg-background px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-location"
                  className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
                >
                  Location (optional)
                </label>
                <input
                  id="profile-location"
                  type="text"
                  maxLength={100}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="San Francisco, CA"
                  className="mt-1.5 w-full rounded-sm border border-rule bg-background px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Avatar accent
                </span>
                <div className="mt-2 flex items-center gap-2">
                  {AVATAR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAvatarColor(hex)}
                      aria-label={`Select color ${hex}`}
                      aria-pressed={avatarColor === hex}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        avatarColor === hex ? "scale-110 border-ink ring-2 ring-gold" : "border-white/50"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-bio"
                className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted"
              >
                Short bio ({bio.length}/180)
              </label>
              <textarea
                id="profile-bio"
                rows={2}
                maxLength={180}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Founder tracking AI infra, cloud security, and semiconductor supply chains."
                className="mt-1.5 w-full rounded-sm border border-rule bg-background px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                Desks you follow
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DESK_TAGS.map((tag) => {
                  const active = tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      aria-pressed={active}
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-rule text-ink-soft hover:border-gold/60"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-2.5 rounded-sm border border-rule bg-surface-2/60 p-3 text-xs leading-5 text-ink-soft">
              <input
                type="checkbox"
                checked={publicProfile}
                onChange={(e) => setPublicProfile(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#d4a64a]"
              />
              <span>
                <strong className="text-ink">Enable public reader page</strong> — publish your
                display name, bio, and curated reading list at{" "}
                <code className="text-gold">/readers/{profile?.handle || "your-handle"}</code> so
                colleagues can browse signals you bookmarked.
              </span>
            </label>

            {profileMessage ? (
              <p
                role="status"
                className={`text-xs font-semibold ${
                  profileMessage.kind === "ok" ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {profileMessage.text}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                data-testid="save-profile-btn"
                className="gold-gradient rounded-sm px-5 py-2.5 text-xs font-semibold text-navy-deep transition hover:brightness-105 disabled:opacity-60"
              >
                {savingProfile ? "Syncing profile…" : "Save & Sync Profile"}
              </button>

              {profile ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="text-xs font-medium text-muted underline decoration-rule underline-offset-4 hover:text-rose-600"
                >
                  Disconnect this browser
                </button>
              ) : null}
            </div>
          </form>

          {/* Right Rail: Sharing & Attribution Guide */}
          <aside className="space-y-4">
            <div className="paper-card p-5">
              <h3 className="font-serif-display text-lg font-semibold text-ink">
                How Sharing Works
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs leading-5 text-ink-soft">
                <li>
                  <strong className="text-ink">1-Click Multi-Channel Share:</strong> Share any
                  dossier to X, LinkedIn, Reddit, Hacker News, Bluesky, Digg, WhatsApp, or Email —
                  or copy an executive brief + link in one tap.
                </li>
                <li>
                  <strong className="text-ink">Referral Attribution:</strong> Once your profile
                  handle is active, shared URLs automatically append{" "}
                  <code className="text-gold">?ref=@{profile?.handle || "handle"}</code> and tally
                  your shared count.
                </li>
                <li>
                  <strong className="text-ink">Curated Public Lists:</strong> Toggle public profile
                  on to turn your saved bookmarks and personal notes into a shareable intelligence
                  page at <code className="text-gold">/readers/@handle</code>.
                </li>
              </ul>
            </div>
          </aside>
        </section>
      )}
    </div>
  );
}
