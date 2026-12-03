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
  tags: string[];
  addedAt: number;
  /** Where the row came from, for honest funnel numbers. */
  source: string;
}

export interface SubscriberStore {
  subscribers: Subscriber[];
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
 * Record an address. Re-submitting an existing address merges tags rather than
 * creating a second row or failing — a reader who adds a desk should not have
 * to wonder whether they are now on the list twice.
 */
export async function addSubscriber(
  email: string,
  tags: IcpTag[],
  source = "footer",
): Promise<AddSubscriberResult> {
  const normalized = normalizeEmail(email);
  if (!normalized) throw new Error("invalid email");
  let created = false;
  const store = await updateDoc<SubscriberStore>(DOC, { subscribers: [] }, (current) => {
    current.subscribers ??= [];
    const existing = current.subscribers.find((s) => s.email === normalized);
    if (existing) {
      existing.tags = [...new Set([...existing.tags, ...tags])];
      return current;
    }
    created = true;
    current.subscribers.push({
      email: normalized,
      tags: [...tags],
      addedAt: Date.now(),
      source,
    });
    return current;
  });
  const subscriber =
    store.subscribers.find((s) => s.email === normalized) ?? {
      email: normalized,
      tags: [...tags],
      addedAt: Date.now(),
      source,
    };
  return { subscriber, created, total: store.subscribers.length };
}
