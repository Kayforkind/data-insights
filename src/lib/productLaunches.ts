import { createHash } from "node:crypto";
import { readDoc, updateDoc } from "./storage";
import { normalizeEmail, normalizeName } from "./subscribers";

/**
 * Founder Product Launches ("Launch your product" — /launch).
 *
 * Rules enforced server-side:
 *  - Business / custom-domain email required (personal/disposable webmail blocked).
 *  - Strictly 1 product submission per business email address.
 *  - Founder email is kept private server-side; public cards display @companyDomain.
 *  - Strictly 1 upvote per visitor IP per product (salted SHA-256 hash — zero raw IPs stored).
 */

const DOC = "product-launches.json";

export const LAUNCH_CATEGORIES = [
  "AI & Agents",
  "Developer Tools",
  "SaaS & Ops",
  "Security & Privacy",
  "Data & Infra",
  "Design & Media",
  "Fintech",
  "Hardware & Deep Tech",
] as const;

export type LaunchCategory = (typeof LAUNCH_CATEGORIES)[number];

/** Free consumer & disposable email providers blocked for business-email enforcement. */
const CONSUMER_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.ca",
  "yahoo.in",
  "ymail.com",
  "rocketmail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "outlook.com",
  "live.com",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "protonmail.ch",
  "pm.me",
  "mail.com",
  "gmx.com",
  "gmx.net",
  "zoho.com",
  "yandex.com",
  "yandex.ru",
  "fastmail.com",
  "tutanota.com",
  "tuta.io",
  "hey.com",
  "qq.com",
  "163.com",
  "126.com",
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "10minutemail.com",
  "yopmail.com",
  "sharklasers.com",
  "trashmail.com",
  "dispostable.com",
  "getnada.com",
  "burnermail.io",
]);

export interface ProductLaunch {
  id: string;
  productName: string;
  tagline: string;
  description: string;
  productUrl: string;
  category: LaunchCategory;
  founderName: string;
  /** Stored server-side only (admin desk + duplicate check); never sent to public clients. */
  founderEmail: string;
  companyDomain: string;
  votes: number;
  /** Salted SHA-256 hashes of (launchId + voterIp) — never stores raw IPs. */
  voterIpHashes: string[];
  createdAt: number;
}

export interface PublicProductLaunch {
  id: string;
  productName: string;
  tagline: string;
  description: string;
  productUrl: string;
  category: LaunchCategory;
  founderName: string;
  companyDomain: string;
  votes: number;
  votedByMe: boolean;
  createdAt: number;
}

interface ProductLaunchStore {
  launches: ProductLaunch[];
}

/** First live real product so the Launch desk showcases an actual working example on day one. */
const SEED_LAUNCHES: ProductLaunch[] = [
  {
    id: "pdf-studio",
    productName: "PDF Studio by NavigatorsLab",
    tagline: "Free, open-source browser PDF editor with local text editing, OCR, form fill & e-sign",
    description:
      "Edits existing PDF text in place, runs local Tesseract OCR, fills forms, redacts sensitive fields, and signs documents 100% inside your browser with zero file uploads or accounts.",
    productUrl: "https://navigatorslab.com/pdf-studio/",
    category: "Security & Privacy",
    founderName: "Kazim Merchant",
    founderEmail: "ceo@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    votes: 1,
    voterIpHashes: [],
    createdAt: Date.UTC(2026, 11, 1, 12, 0, 0),
  },
];

function cleanText(raw: unknown, min: number, max: number): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
  return cleaned.length >= min ? cleaned : null;
}

export function normalizeProductUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 240) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith("http://") || trimmed.startsWith("https://") ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  if (
    !host.includes(".") ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(host)
  ) {
    return null;
  }
  return parsed.toString();
}

export function isBusinessEmail(
  raw: unknown,
): { ok: true; email: string; domain: string } | { ok: false; error: string } {
  const email = normalizeEmail(typeof raw === "string" ? raw : undefined);
  if (!email) {
    return { ok: false, error: "Please enter a valid business email address." };
  }
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (!domain || CONSUMER_EMAIL_DOMAINS.has(domain)) {
    return {
      ok: false,
      error:
        "Please use a company / business email address (personal webmail domains like gmail.com or outlook.com are not accepted).",
    };
  }
  return { ok: true, email, domain };
}

export function hashVoterIp(launchId: string, ip: string): string {
  const salt = process.env.VOTE_IP_SALT || "navigators-insights-launch-v1";
  return createHash("sha256")
    .update(`${salt}:${launchId}:${ip.trim().toLowerCase()}`)
    .digest("hex")
    .slice(0, 24);
}

function makeLaunchId(productName: string, domain: string): string {
  const slug = productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const digest = createHash("sha256").update(`${productName}:${domain}`).digest("hex").slice(0, 6);
  return `${slug || "product"}-${digest}`;
}

export function toPublicLaunch(item: ProductLaunch, viewerIp?: string): PublicProductLaunch {
  const votedByMe = viewerIp ? item.voterIpHashes.includes(hashVoterIp(item.id, viewerIp)) : false;
  return {
    id: item.id,
    productName: item.productName,
    tagline: item.tagline,
    description: item.description,
    productUrl: item.productUrl,
    category: item.category,
    founderName: item.founderName,
    companyDomain: item.companyDomain,
    votes: item.votes,
    votedByMe,
    createdAt: item.createdAt,
  };
}

async function readStore(): Promise<ProductLaunch[]> {
  const doc = await readDoc<ProductLaunchStore>(DOC);
  if (!doc || !Array.isArray(doc.launches) || doc.launches.length === 0) {
    return SEED_LAUNCHES.map((item) => ({ ...item, voterIpHashes: [...item.voterIpHashes] }));
  }
  return doc.launches;
}

/** Public listing sorted by votes descending, then newest first (emails & IP hashes stripped). */
export async function listPublicLaunches(viewerIp?: string): Promise<PublicProductLaunch[]> {
  const items = await readStore();
  return [...items]
    .sort((a, b) => b.votes - a.votes || b.createdAt - a.createdAt)
    .map((item) => toPublicLaunch(item, viewerIp));
}

/** Admin view including private founderEmail for outreach / moderation. */
export async function readAllLaunchesAdmin(): Promise<ProductLaunch[]> {
  const items = await readStore();
  return [...items].sort((a, b) => b.createdAt - a.createdAt);
}

export interface SubmitLaunchInput {
  productName: unknown;
  tagline: unknown;
  description: unknown;
  productUrl: unknown;
  category: unknown;
  founderName: unknown;
  founderEmail: unknown;
}

export type SubmitLaunchResult =
  | { ok: true; launch: PublicProductLaunch }
  | { ok: false; status: number; error: string };

export async function submitProductLaunch(
  input: SubmitLaunchInput,
  submitterIp: string,
): Promise<SubmitLaunchResult> {
  const productName = cleanText(input.productName, 2, 60);
  if (!productName) {
    return { ok: false, status: 400, error: "Product name must be 2–60 characters." };
  }
  const tagline = cleanText(input.tagline, 10, 120);
  if (!tagline) {
    return { ok: false, status: 400, error: "One-line tagline must be 10–120 characters." };
  }
  const description = cleanText(input.description, 25, 500);
  if (!description) {
    return { ok: false, status: 400, error: "Description must be 25–500 characters." };
  }
  const productUrl = normalizeProductUrl(input.productUrl);
  if (!productUrl) {
    return { ok: false, status: 400, error: "Please provide a valid public https:// product URL." };
  }
  const category = LAUNCH_CATEGORIES.find((c) => c === input.category);
  if (!category) {
    return { ok: false, status: 400, error: "Please choose a valid product category." };
  }
  const founderName = normalizeName(input.founderName);
  if (!founderName) {
    return { ok: false, status: 400, error: "Please enter the founder's name (2–80 characters)." };
  }
  const biz = isBusinessEmail(input.founderEmail);
  if (!biz.ok) {
    return { ok: false, status: 400, error: biz.error };
  }

  let duplicateError: string | null = null;
  let created: ProductLaunch | null = null;

  await updateDoc<ProductLaunchStore>(
    DOC,
    { launches: SEED_LAUNCHES.map((s) => ({ ...s, voterIpHashes: [...s.voterIpHashes] })) },
    (store) => {
      if (!Array.isArray(store.launches) || store.launches.length === 0) {
        store.launches = SEED_LAUNCHES.map((s) => ({ ...s, voterIpHashes: [...s.voterIpHashes] }));
      }
      if (store.launches.some((item) => item.founderEmail === biz.email)) {
        duplicateError =
          "This business email already has a product listed (limit: 1 product per business email).";
        return store;
      }
      const id = makeLaunchId(productName, biz.domain);
      const launch: ProductLaunch = {
        id,
        productName,
        tagline,
        description,
        productUrl,
        category,
        founderName,
        founderEmail: biz.email,
        companyDomain: biz.domain,
        votes: 1,
        voterIpHashes: [hashVoterIp(id, submitterIp)],
        createdAt: Date.now(),
      };
      store.launches.unshift(launch);
      created = launch;
      return store;
    },
  );

  if (duplicateError) {
    return { ok: false, status: 409, error: duplicateError };
  }
  if (!created) {
    return { ok: false, status: 500, error: "Could not save your product launch." };
  }
  return { ok: true, launch: toPublicLaunch(created, submitterIp) };
}

export type VoteLaunchResult =
  | { ok: true; alreadyVoted: false; votes: number }
  | { ok: false; alreadyVoted: boolean; status: number; votes?: number; error: string };

export async function voteProductLaunch(id: string, voterIp: string): Promise<VoteLaunchResult> {
  const cleanId = id.trim();
  if (!cleanId) return { ok: false, alreadyVoted: false, status: 400, error: "Invalid product id." };

  let outcome: VoteLaunchResult = {
    ok: false,
    alreadyVoted: false,
    status: 404,
    error: "Product not found.",
  };

  await updateDoc<ProductLaunchStore>(
    DOC,
    { launches: SEED_LAUNCHES.map((s) => ({ ...s, voterIpHashes: [...s.voterIpHashes] })) },
    (store) => {
      if (!Array.isArray(store.launches) || store.launches.length === 0) {
        store.launches = SEED_LAUNCHES.map((s) => ({ ...s, voterIpHashes: [...s.voterIpHashes] }));
      }
      const target = store.launches.find((item) => item.id === cleanId);
      if (!target) return store;

      const hash = hashVoterIp(target.id, voterIp);
      target.voterIpHashes ??= [];
      if (target.voterIpHashes.includes(hash)) {
        outcome = {
          ok: false,
          alreadyVoted: true,
          status: 409,
          votes: target.votes,
          error: "Your IP has already voted for this product (limit: 1 vote per IP).",
        };
        return store;
      }

      target.voterIpHashes.push(hash);
      target.votes += 1;
      outcome = { ok: true, alreadyVoted: false, votes: target.votes };
      return store;
    },
  );

  return outcome;
}
