import { authorSlug } from "./identity";
import { readDoc, updateDoc } from "./storage";
import {
  normalizeEmail,
  normalizeLocation,
  normalizeName,
  normalizeTags,
  type IcpTag,
} from "./subscribers";

/**
 * Cloud-synced Reader Profiles & Bookmarks (`reader-profiles.json` in STORE_KV).
 *
 * - Authenticated by an opaque, HttpOnly random token cookie (`ni_profile_token`).
 * - Supports instant bookmarking before signup (auto-provisions a lightweight
 *   session profile) and seamless cross-device recovery by entering the same
 *   email address (merges guest bookmarks cleanly without duplicates).
 * - Public profiles power `/readers/[slug]` reading lists when `publicProfile`
 *   is enabled; secret tokens are always stripped before API responses.
 */

export const PROFILE_COOKIE = "ni_profile_token";
export const AVATAR_COLORS = [
  "#1C66EB",
  "#B88B3D",
  "#0D7C66",
  "#7C3AED",
  "#DC2626",
  "#0891B2",
] as const;

const PROFILES_DOC = "reader-profiles.json";
const MAX_BOOKMARKS = 500;
const STORY_ID_RE = /^[a-z0-9-]+$/i;

export interface SavedBookmark {
  storyId: string;
  savedAt: number;
  note?: string;
}

export interface ReaderProfile {
  id: string;
  handle: string;
  token: string;
  name: string;
  email?: string;
  bio?: string;
  location?: string;
  avatarColor: string;
  tags: IcpTag[];
  publicProfile: boolean;
  bookmarks: SavedBookmark[];
  sharedCount: number;
  createdAt: number;
  updatedAt: number;
}

export type ClientReaderProfile = Omit<ReaderProfile, "token">;

export interface PublicReaderProfileView {
  id: string;
  handle: string;
  name: string;
  bio?: string;
  location?: string;
  avatarColor: string;
  tags: IcpTag[];
  bookmarks: SavedBookmark[];
  sharedCount: number;
  createdAt: number;
}

interface ReaderProfilesDoc {
  version: 1;
  profiles: Record<string, ReaderProfile>;
}

function emptyDoc(): ReaderProfilesDoc {
  return { version: 1, profiles: {} };
}

function randomHex(byteLen = 16): string {
  const bytes = new Uint8Array(byteLen);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizeBio(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001F<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  return cleaned || undefined;
}

function normalizeBookmarkNote(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001F<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 280);
  return cleaned || undefined;
}

function normalizeAvatarColor(raw: unknown, fallback?: string): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim().toUpperCase();
    const matched = AVATAR_COLORS.find((c) => c.toUpperCase() === trimmed);
    if (matched) return matched;
  }
  if (fallback) return fallback;
  return AVATAR_COLORS[0];
}

function normalizeStoryId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim().slice(0, 120);
  if (!clean || !STORY_ID_RE.test(clean)) return null;
  return clean;
}

function pickUniqueHandle(
  baseInput: string,
  profiles: Record<string, ReaderProfile>,
  excludeId?: string,
): string {
  const base = authorSlug(baseInput);
  const taken = new Set<string>();
  for (const profile of Object.values(profiles)) {
    if (excludeId && profile.id === excludeId) continue;
    taken.add(profile.handle);
  }
  if (!taken.has(base)) return base;
  for (let i = 2; i < 500; i++) {
    const candidate = `${base.slice(0, 42)}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base.slice(0, 38)}-${randomHex(3)}`;
}

function mergeBookmarkIds(
  existing: SavedBookmark[],
  incomingIds: string[] | undefined,
  now: number,
): SavedBookmark[] {
  if (!incomingIds || incomingIds.length === 0) return existing.slice(0, MAX_BOOKMARKS);
  const seen = new Set(existing.map((b) => b.storyId));
  const prepended: SavedBookmark[] = [];
  for (const raw of incomingIds) {
    const storyId = normalizeStoryId(raw);
    if (!storyId || seen.has(storyId)) continue;
    seen.add(storyId);
    prepended.push({ storyId, savedAt: now });
  }
  return [...prepended, ...existing].slice(0, MAX_BOOKMARKS);
}

/** Extract `ni_profile_token` from a raw Cookie header. */
export function profileTokenFromCookieHeader(
  cookieHeader: string | null | undefined,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === PROFILE_COOKIE) {
      const val = rest.join("=").trim();
      if (/^[a-f0-9]{16,64}$/i.test(val)) return val;
    }
  }
  return null;
}

/** Build the Set-Cookie header value for `ni_profile_token`. */
export function buildProfileCookieHeader(token: string, isHttps: boolean): string {
  return `${PROFILE_COOKIE}=${token}; HttpOnly; Path=/; Max-Age=31536000; SameSite=Lax${
    isHttps ? "; Secure" : ""
  }`;
}

/** Build a clearing Set-Cookie header for signing out on the current device. */
export function clearProfileCookieHeader(isHttps: boolean): string {
  return `${PROFILE_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${
    isHttps ? "; Secure" : ""
  }`;
}

/** Strip secret session token before returning a profile to client JS. */
export function toClientProfile(profile: ReaderProfile): ClientReaderProfile {
  const { token: _secret, ...safe } = profile;
  void _secret;
  return safe;
}

async function readStore(): Promise<ReaderProfilesDoc> {
  const doc = await readDoc<ReaderProfilesDoc>(PROFILES_DOC);
  if (!doc || typeof doc !== "object" || !doc.profiles || typeof doc.profiles !== "object") {
    return emptyDoc();
  }
  return doc;
}

export async function getProfileByToken(
  token: string | null | undefined,
): Promise<ReaderProfile | null> {
  if (!token || !/^[a-f0-9]{16,64}$/i.test(token)) return null;
  const doc = await readStore();
  for (const profile of Object.values(doc.profiles)) {
    if (profile.token === token) return profile;
  }
  return null;
}

export async function getPublicProfileByHandle(
  slug: string,
): Promise<PublicReaderProfileView | null> {
  const clean = slug.trim().toLowerCase();
  if (!clean) return null;
  const doc = await readStore();
  for (const profile of Object.values(doc.profiles)) {
    if (profile.handle === clean && profile.publicProfile !== false) {
      return {
        id: profile.id,
        handle: profile.handle,
        name: profile.name,
        bio: profile.bio,
        location: profile.location,
        avatarColor: profile.avatarColor,
        tags: profile.tags,
        bookmarks: profile.bookmarks,
        sharedCount: profile.sharedCount,
        createdAt: profile.createdAt,
      };
    }
  }
  return null;
}

export interface UpsertProfileInput {
  token?: string | null;
  name?: string;
  email?: string;
  bio?: string;
  location?: string;
  avatarColor?: string;
  tags?: unknown;
  publicProfile?: boolean;
  mergeBookmarks?: string[];
  now?: number;
}

/**
 * Create or update a Reader Profile.
 * If `email` matches an existing profile, re-links to that profile (cross-device
 * sync) and merges any guest bookmarks into it without losing history.
 */
export async function upsertReaderProfile(
  input: UpsertProfileInput,
): Promise<{ profile: ReaderProfile; created: boolean }> {
  const now = input.now ?? Date.now();
  const cleanEmail = normalizeEmail(input.email);
  const cleanName = normalizeName(input.name);
  const cleanLocation = normalizeLocation(input.location);
  const hasBioField = input.bio !== undefined;
  const cleanBio = normalizeBio(input.bio);
  const hasTagsField = input.tags !== undefined;
  const cleanTags = hasTagsField ? normalizeTags(input.tags) : undefined;

  let created = false;
  let resultProfile: ReaderProfile | null = null;

  await updateDoc<ReaderProfilesDoc>(PROFILES_DOC, emptyDoc(), (doc) => {
    doc.version = 1;
    doc.profiles ??= {};

    const byToken = input.token
      ? Object.values(doc.profiles).find((p) => p.token === input.token)
      : undefined;
    const byEmail = cleanEmail
      ? Object.values(doc.profiles).find((p) => p.email === cleanEmail)
      : undefined;

    // Cross-device email match takes precedence so returning readers get their
    // existing profile, handle, and cloud bookmarks on any device.
    const target = byEmail ?? byToken;

    if (target) {
      // If user had a temporary guest-only profile in this browser and just
      // signed in with their existing email, carry over guest bookmarks too.
      const guestBookmarks =
        byToken && byEmail && byToken.id !== byEmail.id
          ? byToken.bookmarks.map((b) => b.storyId)
          : [];
      const mergedIncoming = [...(input.mergeBookmarks ?? []), ...guestBookmarks];

      if (cleanName) {
        const previousDefault = target.name === "Reader";
        target.name = cleanName;
        if (previousDefault || !target.handle || target.handle.startsWith("reader")) {
          target.handle = pickUniqueHandle(cleanName, doc.profiles, target.id);
        }
      }
      if (cleanEmail) target.email = cleanEmail;
      if (hasBioField) target.bio = cleanBio;
      if (cleanLocation) target.location = cleanLocation;
      if (input.avatarColor !== undefined) {
        target.avatarColor = normalizeAvatarColor(input.avatarColor, target.avatarColor);
      }
      if (cleanTags !== undefined) target.tags = cleanTags;
      if (typeof input.publicProfile === "boolean") {
        target.publicProfile = input.publicProfile;
      }
      target.bookmarks = mergeBookmarkIds(target.bookmarks ?? [], mergedIncoming, now);
      target.updatedAt = now;
      doc.profiles[target.id] = target;
      resultProfile = { ...target };
      return doc;
    }

    created = true;
    const emailPrefix = cleanEmail ? cleanEmail.split("@")[0] : undefined;
    const displayName = cleanName ?? emailPrefix ?? "Reader";
    const id = `rp-${randomHex(6)}`;
    const handle = pickUniqueHandle(displayName, doc.profiles);
    const colorIdx =
      Math.abs(displayName.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) %
      AVATAR_COLORS.length;
    const fresh: ReaderProfile = {
      id,
      handle,
      token: randomHex(16),
      name: displayName,
      email: cleanEmail ?? undefined,
      bio: cleanBio,
      location: cleanLocation,
      avatarColor: normalizeAvatarColor(input.avatarColor, AVATAR_COLORS[colorIdx]),
      tags: cleanTags ?? [],
      publicProfile: input.publicProfile ?? true,
      bookmarks: mergeBookmarkIds([], input.mergeBookmarks, now),
      sharedCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    doc.profiles[id] = fresh;
    resultProfile = { ...fresh };
    return doc;
  });

  if (!resultProfile) {
    throw new Error("failed to persist reader profile");
  }
  return { profile: resultProfile, created };
}

/**
 * Add, update note on, or remove a bookmarked story.
 * Auto-provisions a lightweight profile if the reader hasn't filled `/profile`
 * yet so cloud syncing works from the very first bookmark tap.
 */
export async function toggleProfileBookmark(input: {
  token?: string | null;
  storyId: string;
  saved?: boolean;
  note?: string;
  now?: number;
}): Promise<{ profile: ReaderProfile; saved: boolean; bookmarks: SavedBookmark[] }> {
  const storyId = normalizeStoryId(input.storyId);
  if (!storyId) throw new Error("invalid story id");
  const now = input.now ?? Date.now();
  const hasNote = input.note !== undefined;
  const cleanNote = normalizeBookmarkNote(input.note);

  let finalProfile: ReaderProfile | null = null;
  let finalSaved = false;

  await updateDoc<ReaderProfilesDoc>(PROFILES_DOC, emptyDoc(), (doc) => {
    doc.version = 1;
    doc.profiles ??= {};

    let profile = input.token
      ? Object.values(doc.profiles).find((p) => p.token === input.token)
      : undefined;

    if (!profile) {
      const id = `rp-${randomHex(6)}`;
      profile = {
        id,
        handle: pickUniqueHandle("reader", doc.profiles),
        token: randomHex(16),
        name: "Reader",
        avatarColor: AVATAR_COLORS[0],
        tags: [],
        publicProfile: false,
        bookmarks: [],
        sharedCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      doc.profiles[id] = profile;
    }

    profile.bookmarks ??= [];
    const idx = profile.bookmarks.findIndex((b) => b.storyId === storyId);
    const shouldSave = typeof input.saved === "boolean" ? input.saved : idx === -1 || hasNote;

    if (shouldSave) {
      if (idx >= 0) {
        if (hasNote) {
          profile.bookmarks[idx] = {
            ...profile.bookmarks[idx],
            note: cleanNote,
          };
        }
      } else {
        profile.bookmarks.unshift({
          storyId,
          savedAt: now,
          ...(cleanNote ? { note: cleanNote } : {}),
        });
        if (profile.bookmarks.length > MAX_BOOKMARKS) {
          profile.bookmarks = profile.bookmarks.slice(0, MAX_BOOKMARKS);
        }
      }
      finalSaved = true;
    } else if (idx >= 0) {
      profile.bookmarks.splice(idx, 1);
      finalSaved = false;
    } else {
      finalSaved = false;
    }

    profile.updatedAt = now;
    doc.profiles[profile.id] = profile;
    finalProfile = { ...profile, bookmarks: [...profile.bookmarks] };
    return doc;
  });

  if (!finalProfile) {
    throw new Error("failed to update bookmark");
  }
  const resolved: ReaderProfile = finalProfile;
  return {
    profile: resolved,
    saved: finalSaved,
    bookmarks: resolved.bookmarks,
  };
}

/** Increment the reader's share counter (best-effort; no-op when unauthenticated). */
export async function recordProfileShare(
  token: string | null | undefined,
  now = Date.now(),
): Promise<number> {
  if (!token || !/^[a-f0-9]{16,64}$/i.test(token)) return 0;
  let nextCount = 0;
  await updateDoc<ReaderProfilesDoc>(PROFILES_DOC, emptyDoc(), (doc) => {
    doc.version = 1;
    doc.profiles ??= {};
    const profile = Object.values(doc.profiles).find((p) => p.token === token);
    if (!profile) return doc;
    profile.sharedCount = (profile.sharedCount ?? 0) + 1;
    profile.updatedAt = now;
    nextCount = profile.sharedCount;
    doc.profiles[profile.id] = profile;
    return doc;
  });
  return nextCount;
}
