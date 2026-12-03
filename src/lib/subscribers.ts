import { readDoc, updateDoc } from "./storage";

/**
 * The Daily Scout list.
 *
 * The audit's "no trust or acquisition layer" was accurate: the site had no
 * account, no signup, no way to say "send me this tomorrow", so a reader who
 * liked the brief had nothing to click and no way back. This is the thinnest
 * honest version of that missing step — an address, optionally which desks you
 * care about, stored server-side and nothing else.
 *
 * What it is NOT is a promise of mail. No delivery provider is configured, and
 * the form says so rather than collecting addresses under a promise the system
 * cannot keep. The list is real, the intent is recorded, and the send begins
 * the day delivery is wired — at which point the ICP tags already tell us which
 * edition each person wants.
 */

const DOC = "subscribers.json";

/** Desks a reader can ask for. Deliberately the founder-relevant ones. */
export const ICP_TAGS = [
  "AI infrastructure",
  "Funding & M&A",
  "Security",
  "Policy & regulation",
  "Consumer tech",
  "Climate & deep tech",
  "Developer tooling",
  "Bio & health",
] as const;

export type IcpTag = (typeof ICP_TAGS)[number];

export interface Subscriber {
  email: string;
  name?: string;
  location?: string;
  /** Cloudflare edge geo snapshot at signup (city/region/country) when available. */
  detectedGeo?: string;
  marketingConsent?: boolean;
  tags: string[];
  addedAt: number;
  updatedAt?: number;
  /** Where the row came from ("gate", "footer", etc.), for honest funnel numbers. */
  source: string;
}

export interface SubscriberProfileInput {
  name?: string;
  location?: string;
  detectedGeo?: string;
  marketingConsent?: boolean;
}

export interface SubscriberStore {
  subscribers: Subscriber[];
}

/** Sanitize a reader name (2–80 chars, no control chars or angle brackets). */
export function normalizeName(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001F<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned.length >= 2 ? cleaned : undefined;
}

/** Sanitize a reader location string (2–100 chars, e.g. "Austin, TX, US"). */
export function normalizeLocation(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw
    .replace(/[\u0000-\u001F<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return cleaned.length >= 2 ? cleaned : undefined;
}

/**
 * A deliberately plain email check. The only authoritative test for an address
 * is delivering to it, and a stricter regex mostly rejects real addresses; the
 * job here is to keep junk and obvious typos out of the store.
 */
export function normalizeEmail(raw: string | null | undefined): string | null {
  const email = raw?.trim().toLowerCase() ?? "";
  if (email.length < 6 || email.length > 254) return null;
  if (/\s/.test(email)) return null;
  const parts = email.split("@");
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (!local || local.length > 64) return null;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return null;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return null;
  if (domain.endsWith(".invalid") || domain.endsWith(".test")) return null;
  return email;
}

/** Keep only tags we recognise, in the canonical order. */
export function normalizeTags(input: unknown): IcpTag[] {
  if (!Array.isArray(input)) return [];
  const wanted = new Set(
    input.filter((t): t is string => typeof t === "string").map((t) => t.trim().toLowerCase()),
  );
  return ICP_TAGS.filter((tag) => wanted.has(tag.toLowerCase()));
}

export async function readSubscribers(): Promise<Subscriber[]> {
  const store = await readDoc<SubscriberStore>(DOC);
  return store?.subscribers ?? [];
}

export async function subscriberCount(): Promise<number> {
  return (await readSubscribers()).length;
}

export interface AddSubscriberResult {
  /** The stored row (existing rows keep their original addedAt). */
  subscriber: Subscriber;
  created: boolean;
  total: number;
}

/**
 * Record an address + optional reader profile. Re-submitting an existing
 * address merges tags and refreshes profile fields rather than creating a
 * duplicate row.
 */
export async function addSubscriber(
  email: string,
  tags: IcpTag[],
  source = "footer",
  profile?: SubscriberProfileInput,
): Promise<AddSubscriberResult> {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error("invalid email");
  const cleanName = normalizeName(profile?.name);
  const cleanLocation = normalizeLocation(profile?.location);
  const cleanGeo = normalizeLocation(profile?.detectedGeo);
  const consent =
    typeof profile?.marketingConsent === "boolean" ? profile.marketingConsent : undefined;

  let created = false;
  const now = Date.now();
  const store = await updateDoc<SubscriberStore>(DOC, { subscribers: [] }, (current) => {
    current.subscribers ??= [];
    const existing = current.subscribers.find((s) => s.email === normalized);
    if (existing) {
      existing.tags = [...new Set([...existing.tags, ...tags])];
      if (cleanName) existing.name = cleanName;
      if (cleanLocation) existing.location = cleanLocation;
      if (cleanGeo) existing.detectedGeo = cleanGeo;
      if (consent !== undefined) existing.marketingConsent = consent;
      existing.updatedAt = now;
      return current;
    }
    created = true;
    const row: Subscriber = {
      email: normalized,
      tags: [...tags],
      addedAt: now,
      source,
    };
    if (cleanName) row.name = cleanName;
    if (cleanLocation) row.location = cleanLocation;
    if (cleanGeo) row.detectedGeo = cleanGeo;
    if (consent !== undefined) row.marketingConsent = consent;
    current.subscribers.push(row);
    return current;
  });
  const subscriber =
    store.subscribers.find((s) => s.email === normalized) ?? {
      email: normalized,
      name: cleanName,
      location: cleanLocation,
      detectedGeo: cleanGeo,
      marketingConsent: consent,
      tags: [...tags],
      addedAt: now,
      source,
    };
  return { subscriber, created, total: store.subscribers.length };
}

function csvCell(value: string): string {
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) before RFC-4180 quoting.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/** RFC-4180 CSV export of subscribers, safe for Excel / Google Sheets / ESP import. */
export function subscribersToCsv(rows: readonly Subscriber[]): string {
  const header =
    "email,name,location,detected_geo,marketing_consent,tags,source,added_at_iso";
  const lines = rows.map((r) =>
    [
      r.email,
      r.name ?? "",
      r.location ?? "",
      r.detectedGeo ?? "",
      r.marketingConsent === false ? "no" : "yes",
      r.tags.join("; "),
      r.source,
      new Date(r.addedAt).toISOString(),
    ]
      .map(csvCell)
      .join(","),
  );
  return [header, ...lines].join("\r\n") + "\r\n";
}
