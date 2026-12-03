import { createHash } from "node:crypto";
import { readDoc, updateDoc } from "./storage";
import { normalizeEmail, normalizeName } from "./subscribers";
import { checkContentSafety, isSafePublicRecord } from "./contentSafety";
import { moderateText } from "./moderation";

/**
 * Navigators Insights Community Feed & Product Launches (/launch & /launch/[id]).
 *
 * Hacker News–style builder feed supporting:
 *  - Show NI ("show"): product/tool/repo launches (business email earns verified @domain badge, 1 flagship per business email; indie builders may also post with non-disposable email)
 *  - Links ("link"): technical articles, papers, repos, security advisories
 *  - Ask NI ("ask"): founder questions & text discussions (URL optional)
 *  - Threaded community comments on every post (/launch/[id])
 *  - Strictly 1 upvote per visitor IP per post (salted SHA-256 — zero raw IPs stored)
 *  - Strict multi-layer anti-porn / anti-adult / anti-spam gate on every post & comment
 */

const DOC = "product-launches.json";

export const LAUNCH_POST_TYPES = ["show", "link", "ask"] as const;
export type LaunchPostType = (typeof LAUNCH_POST_TYPES)[number];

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

/** Disposable / burner email providers blocked across ALL community posts. */
const DISPOSABLE_EMAIL_DOMAINS = new Set([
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
  "temp-mail.org",
  "guerrillamail.info",
  "mohmal.com",
  "maildrop.cc",
]);

/** Free consumer & disposable email providers blocked for business-email verification. */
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
  ...DISPOSABLE_EMAIL_DOMAINS,
]);

export interface LaunchComment {
  id: string;
  author: string;
  companyDomain?: string;
  text: string;
  createdAt: number;
  status: "approved" | "removed";
}

export interface ProductLaunch {
  id: string;
  postType?: LaunchPostType;
  productName: string;
  tagline: string;
  description: string;
  productUrl: string;
  category: LaunchCategory;
  founderName: string;
  /** Stored server-side only (admin desk + anti-spam check); never sent to public clients. */
  founderEmail: string;
  companyDomain: string;
  verifiedDomain?: boolean;
  votes: number;
  /** Salted SHA-256 hashes of (launchId + voterIp) — never stores raw IPs. */
  voterIpHashes: string[];
  comments?: LaunchComment[];
  createdAt: number;
}

export interface PublicProductLaunch {
  id: string;
  postType: LaunchPostType;
  productName: string;
  tagline: string;
  description: string;
  productUrl: string;
  /** Hostname of productUrl (e.g. "github.com"), or "" for text-only Ask NI threads. */
  domain: string;
  category: LaunchCategory;
  founderName: string;
  companyDomain: string;
  verifiedDomain: boolean;
  votes: number;
  commentCount: number;
  hnScore: number;
  votedByMe: boolean;
  createdAt: number;
}

interface ProductLaunchStore {
  launches: ProductLaunch[];
  seededHnFeedV1?: boolean;
}

/** Real, honest builder seed feed so /launch feels alive like HN from day one. */
const SEED_LAUNCHES: ProductLaunch[] = [
  {
    id: "pdf-studio",
    postType: "show",
    productName: "PDF Studio by NavigatorsLab",
    tagline: "Free, open-source browser PDF editor with local text editing, OCR, form fill & e-sign",
    description:
      "Edits existing PDF text in place, runs local Tesseract OCR, fills forms, redacts sensitive fields, and signs documents 100% inside your browser with zero file uploads or accounts.",
    productUrl: "https://navigatorslab.com/pdf-studio/",
    category: "Security & Privacy",
    founderName: "Kazim Merchant",
    founderEmail: "ceo@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    verifiedDomain: true,
    votes: 1,
    voterIpHashes: [],
    comments: [
      {
        id: "seed-c1",
        author: "Kazim Merchant",
        companyDomain: "navigatorslab.com",
        text: "Built this because editing or redacting a sensitive PDF shouldn't require uploading contracts to a cloud server. Happy to answer questions on the in-place content-stream rewriter and Tesseract WASM worker architecture.",
        createdAt: Date.UTC(2026, 11, 1, 12, 15, 0),
        status: "approved",
      },
    ],
    createdAt: Date.UTC(2026, 11, 1, 12, 0, 0),
  },
  {
    id: "navigatorslab-tools-suite",
    postType: "show",
    productName: "NavigatorsLab Tools — 24 local-first browser tools + stateless MCP endpoint",
    tagline: "EXIF GPS stripper, binary-search image shrinker, receipt OCR, e-sign, QR & audio trim under CSP default-src 'none'",
    description:
      "Every tool processes files strictly inside your tab (verified by 29 automated Playwright security checks asserting zero non-self network requests after load) and exposes a stateless JSON-RPC 2.0 MCP server at POST /tools/mcp for AI agents.",
    productUrl: "https://navigatorslab.com/tools/",
    category: "Developer Tools",
    founderName: "Kazim Merchant",
    founderEmail: "tools@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    verifiedDomain: true,
    votes: 1,
    voterIpHashes: [],
    comments: [
      {
        id: "seed-c2",
        author: "NavigatorsLab Team",
        companyDomain: "navigatorslab.com",
        text: "Our favorite engineering constraint: every release runs Playwright over all pages and fails CI if a single non-self request fires or any cookie is written.",
        createdAt: Date.UTC(2026, 11, 2, 15, 20, 0),
        status: "approved",
      },
    ],
    createdAt: Date.UTC(2026, 11, 2, 15, 0, 0),
  },
  {
    id: "redact-lint-cli",
    postType: "show",
    productName: "redact-lint — Rust CLI & GitHub Action to catch fake painted-over PDF redactions",
    tagline: "Detects black vector rectangles drawn over extractable PDF text streams before legal or public filings ship",
    description:
      "Most accidental PDF leaks happen when someone draws a black box over sensitive names instead of purging the underlying text stream. redact-lint scans content streams and bounding-box overlaps in CI and exits non-zero with exact page coordinates.",
    productUrl: "https://github.com/Kayforkind/redact-lint",
    category: "Security & Privacy",
    founderName: "Kazim Merchant",
    founderEmail: "security@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    verifiedDomain: true,
    votes: 1,
    voterIpHashes: [],
    comments: [],
    createdAt: Date.UTC(2026, 11, 2, 19, 30, 0),
  },
  {
    id: "liecatchers-agent-verify",
    postType: "show",
    productName: "liecatchers — Post-run verification CLI that checks coding-agent claims",
    tagline: "Inspects command history, git diffs, lockfiles & file contracts, then emits a signed RECEIPT.json",
    description:
      "Coding agents frequently claim 'all tests pass' while skipping lockfile drift or unverified edits. liecatchers runs 10 deterministic workspace sensors after an agent turn and exits 1 with concrete evidence whenever a contract fails.",
    productUrl: "https://github.com/Kayforkind/liecatchers",
    category: "AI & Agents",
    founderName: "Kazim Merchant",
    founderEmail: "agents@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    verifiedDomain: true,
    votes: 1,
    voterIpHashes: [],
    comments: [],
    createdAt: Date.UTC(2026, 11, 2, 22, 0, 0),
  },
  {
    id: "ask-local-first-workflows",
    postType: "ask",
    productName: "Ask NI: Which daily workflows still force you to upload private files to a SaaS?",
    tagline: "Looking for high-friction document, media, or dev workflows that should run 100% locally in WebAssembly.",
    description:
      "Browser WebAssembly, WebGPU, and WebCrypto now handle OCR, PDF rewriting, audio encoding, and local diffing at native speeds with zero server cost. Which file or developer tasks do you still reluctantly upload to an online SaaS tool today?",
    productUrl: "",
    category: "Developer Tools",
    founderName: "Navigators Insights Desk",
    founderEmail: "desk@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    verifiedDomain: true,
    votes: 1,
    voterIpHashes: [],
    comments: [
      {
        id: "seed-c5",
        author: "Navigators Insights Desk",
        companyDomain: "navigatorslab.com",
        text: "Drop concrete pain points (e.g., bank-statement CSV parsing, CAD mesh repair, video subtitle burn-in, contract redlining) — we review suggestions every week for new open-source builds.",
        createdAt: Date.UTC(2026, 11, 3, 1, 10, 0),
        status: "approved",
      },
    ],
    createdAt: Date.UTC(2026, 11, 3, 1, 0, 0),
  },
  {
    id: "nist-pqc-migration-checklist",
    postType: "link",
    productName: "NIST Post-Quantum Cryptography Standards (ML-KEM / ML-DSA) Transition Resources",
    tagline: "Official NIST FIPS 203/204/205 migration guidance following the major tech firms' joint PQC statement",
    description:
      "Reference documentation and algorithm timelines for teams auditing TLS termination, API signing keys, and long-lived encrypted archives against harvest-now-decrypt-later threats.",
    productUrl: "https://csrc.nist.gov/projects/post-quantum-cryptography",
    category: "Security & Privacy",
    founderName: "Navigators Insights Desk",
    founderEmail: "pqc@navigatorslab.com",
    companyDomain: "navigatorslab.com",
    verifiedDomain: true,
    votes: 1,
    voterIpHashes: [],
    comments: [],
    createdAt: Date.UTC(2026, 11, 3, 3, 0, 0),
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

function cleanBodyText(raw: unknown, min: number, max: number): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B-\u001F<>]/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
  return cleaned.length >= min ? cleaned : null;
}

export function normalizeProductUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 320) return null;
  let parsed: URL;
  try {
    parsed = new URL(
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`,
    );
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

export function extractDomain(rawUrl: string): string {
  if (!rawUrl) return "";
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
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

/**
 * Community poster email validation (HN feed): accepts custom business domains
 * (`isBusiness: true`) and regular personal emails (`isBusiness: false`),
 * while blocking invalid and disposable burner addresses.
 */
export function validatePosterEmail(
  raw: unknown,
):
  | { ok: true; email: string; domain: string; isBusiness: boolean }
  | { ok: false; error: string } {
  const email = normalizeEmail(typeof raw === "string" ? raw : undefined);
  if (!email) {
    return { ok: false, error: "Please enter a valid email address (kept private)." };
  }
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (!domain || DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return {
      ok: false,
      error: "Disposable or temporary email addresses are not allowed.",
    };
  }
  return {
    ok: true,
    email,
    domain,
    isBusiness: !CONSUMER_EMAIL_DOMAINS.has(domain),
  };
}

export function hashVoterIp(launchId: string, ip: string): string {
  const salt = process.env.VOTE_IP_SALT || "navigators-insights-launch-v1";
  return createHash("sha256")
    .update(`${salt}:${launchId}:${ip.trim().toLowerCase()}`)
    .digest("hex")
    .slice(0, 24);
}

function makeLaunchId(productName: string, salt: string): string {
  const slug = productName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  const digest = createHash("sha256").update(`${productName}:${salt}`).digest("hex").slice(0, 6);
  return `${slug || "post"}-${digest}`;
}

/** Hacker News–style time-decayed gravity ranking score. */
export function hnGravityScore(
  votes: number,
  commentCount: number,
  createdAt: number,
  now = Date.now(),
): number {
  const ageHours = Math.max(0, (now - createdAt) / 3_600_000);
  const numerator = Math.max(0.5, votes + 0.5 + commentCount * 0.4);
  return Number((numerator / Math.pow(ageHours + 2, 1.45)).toFixed(6));
}

function approvedComments(item: ProductLaunch): LaunchComment[] {
  return (item.comments ?? []).filter(
    (c) => c.status === "approved" && isSafePublicRecord(c.author, c.text),
  );
}

export function toPublicLaunch(
  item: ProductLaunch,
  viewerIp?: string,
  now = Date.now(),
): PublicProductLaunch {
  const votedByMe = viewerIp ? item.voterIpHashes.includes(hashVoterIp(item.id, viewerIp)) : false;
  const postType: LaunchPostType =
    item.postType === "link" || item.postType === "ask" || item.postType === "show"
      ? item.postType
      : "show";
  const visibleComments = approvedComments(item);
  const commentCount = visibleComments.length;
  const verifiedDomain =
    typeof item.verifiedDomain === "boolean"
      ? item.verifiedDomain
      : Boolean(item.companyDomain && !CONSUMER_EMAIL_DOMAINS.has(item.companyDomain));

  return {
    id: item.id,
    postType,
    productName: item.productName,
    tagline: item.tagline,
    description: item.description,
    productUrl: item.productUrl,
    domain: extractDomain(item.productUrl),
    category: item.category,
    founderName: item.founderName,
    companyDomain: verifiedDomain ? item.companyDomain : "",
    verifiedDomain,
    votes: item.votes,
    commentCount,
    hnScore: hnGravityScore(item.votes, commentCount, item.createdAt, now),
    votedByMe,
    createdAt: item.createdAt,
  };
}

function cloneSeeds(): ProductLaunch[] {
  return SEED_LAUNCHES.map((item) => ({
    ...item,
    voterIpHashes: [...item.voterIpHashes],
    comments: (item.comments ?? []).map((c) => ({ ...c })),
  }));
}

function mergeSeedsIfNeeded(doc: ProductLaunchStore | null): ProductLaunch[] {
  if (!doc || !Array.isArray(doc.launches) || doc.launches.length === 0) {
    return cloneSeeds();
  }
  if (!doc.seededHnFeedV1 && doc.launches.length <= 2) {
    const existingIds = new Set(doc.launches.map((l) => l.id));
    const additions = cloneSeeds().filter((s) => !existingIds.has(s.id));
    return [...doc.launches, ...additions];
  }
  return doc.launches;
}

async function readStore(): Promise<ProductLaunch[]> {
  const doc = await readDoc<ProductLaunchStore>(DOC);
  return mergeSeedsIfNeeded(doc);
}

/** Public HN feed listing filtered through safety check (emails & IP hashes stripped). */
export async function listPublicLaunches(
  viewerIp?: string,
  sort: "top" | "new" | "votes" = "top",
): Promise<PublicProductLaunch[]> {
  const now = Date.now();
  const items = (await readStore()).filter((item) =>
    isSafePublicRecord(
      item.productName,
      `${item.tagline} ${item.description}`,
      item.productUrl,
    ),
  );
  const mapped = items.map((item) => toPublicLaunch(item, viewerIp, now));
  if (sort === "new") {
    return mapped.sort((a, b) => b.createdAt - a.createdAt);
  }
  if (sort === "votes") {
    return mapped.sort((a, b) => b.votes - a.votes || b.createdAt - a.createdAt);
  }
  return mapped.sort((a, b) => b.hnScore - a.hnScore || b.votes - a.votes || b.createdAt - a.createdAt);
}

/** Single public post + visible comments for /launch/[id]. */
export async function getPublicLaunchById(
  id: string,
  viewerIp?: string,
): Promise<{ launch: PublicProductLaunch; comments: LaunchComment[] } | null> {
  const cleanId = id.trim();
  if (!cleanId) return null;
  const items = await readStore();
  const found = items.find((i) => i.id === cleanId);
  if (!found) return null;
  if (
    !isSafePublicRecord(
      found.productName,
      `${found.tagline} ${found.description}`,
      found.productUrl,
    )
  ) {
    return null;
  }
  return {
    launch: toPublicLaunch(found, viewerIp),
    comments: approvedComments(found).sort((a, b) => a.createdAt - b.createdAt),
  };
}

/** Admin view including private founderEmail for outreach / moderation. */
export async function readAllLaunchesAdmin(): Promise<ProductLaunch[]> {
  const items = await readStore();
  return [...items].sort((a, b) => b.createdAt - a.createdAt);
}

export interface SubmitLaunchInput {
  postType?: unknown;
  productName: unknown;
  tagline?: unknown;
  description?: unknown;
  productUrl?: unknown;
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
  const isLegacyCall = input.postType === undefined;
  const postType: LaunchPostType =
    input.postType === "link" || input.postType === "ask" || input.postType === "show"
      ? input.postType
      : "show";

  // 1. Multi-layer anti-porn / anti-adult / abuse safety check FIRST on raw inputs.
  const safety = checkContentSafety({
    title: typeof input.productName === "string" ? input.productName : undefined,
    text: `${typeof input.tagline === "string" ? input.tagline : ""} ${typeof input.description === "string" ? input.description : ""}`,
    url: typeof input.productUrl === "string" ? input.productUrl : undefined,
    author: typeof input.founderName === "string" ? input.founderName : undefined,
  });
  if (!safety.ok) {
    return {
      ok: false,
      status: 400,
      error: "Submission blocked by community safety filter: adult, NSFW, or prohibited content is not allowed.",
    };
  }

  // 2. Field validation tailored by postType (preserving strict legacy contract when postType is omitted).
  const maxTitle = isLegacyCall ? 60 : 140;
  const minTitle = postType === "ask" ? 8 : postType === "link" ? 5 : 2;
  const productName = cleanText(input.productName, minTitle, maxTitle);
  if (!productName) {
    return {
      ok: false,
      status: 400,
      error: `Title must be ${minTitle}–${maxTitle} characters.`,
    };
  }

  const rawUrlStr = typeof input.productUrl === "string" ? input.productUrl.trim() : "";
  let productUrl = "";
  if (postType === "ask") {
    if (rawUrlStr) {
      const normalized = normalizeProductUrl(rawUrlStr);
      if (!normalized) {
        return { ok: false, status: 400, error: "Optional URL must be a valid public https:// link." };
      }
      productUrl = normalized;
    }
  } else {
    const normalized = normalizeProductUrl(input.productUrl);
    if (!normalized) {
      return {
        ok: false,
        status: 400,
        error: "Please provide a valid public https:// URL.",
      };
    }
    productUrl = normalized;
  }

  let tagline = "";
  let description = "";
  if (isLegacyCall) {
    const t = cleanText(input.tagline, 10, 120);
    if (!t) {
      return { ok: false, status: 400, error: "One-line tagline must be 10–120 characters." };
    }
    const d = cleanText(input.description, 25, 500);
    if (!d) {
      return { ok: false, status: 400, error: "Description must be 25–500 characters." };
    }
    tagline = t;
    description = d;
  } else if (postType === "ask") {
    const body = cleanBodyText(input.description, 15, 2000);
    if (!body) {
      return { ok: false, status: 400, error: "Discussion body must be 15–2000 characters." };
    }
    description = body;
    tagline = cleanText(input.tagline, 3, 140) ?? body.replace(/\s+/g, " ").slice(0, 140);
  } else if (postType === "link") {
    description = cleanBodyText(input.description, 0, 1000) ?? "";
    tagline =
      cleanText(input.tagline, 3, 140) ??
      (description ? description.replace(/\s+/g, " ").slice(0, 140) : "");
  } else {
    // postType === "show"
    const body = cleanBodyText(input.description, 15, 1200);
    const rawTag = cleanText(input.tagline, 6, 140);
    if (!body && !rawTag) {
      return {
        ok: false,
        status: 400,
        error: "Please include a concise summary (at least 15 characters) explaining what you built.",
      };
    }
    description = body ?? rawTag!;
    tagline = rawTag ?? description.replace(/\s+/g, " ").slice(0, 140);
  }

  const category = LAUNCH_CATEGORIES.find((c) => c === input.category);
  if (!category) {
    return { ok: false, status: 400, error: "Please choose a valid category." };
  }

  const founderName = normalizeName(input.founderName);
  if (!founderName) {
    return { ok: false, status: 400, error: "Please enter your name or handle (2–80 characters)." };
  }

  // Email validation: legacy requires business email; HN community feed accepts business OR personal (blocks disposables).
  let posterEmail = "";
  let posterDomain = "";
  let isBusiness = false;
  if (isLegacyCall) {
    const biz = isBusinessEmail(input.founderEmail);
    if (!biz.ok) return { ok: false, status: 400, error: biz.error };
    posterEmail = biz.email;
    posterDomain = biz.domain;
    isBusiness = true;
  } else {
    const checked = validatePosterEmail(input.founderEmail);
    if (!checked.ok) return { ok: false, status: 400, error: checked.error };
    posterEmail = checked.email;
    posterDomain = checked.isBusiness ? checked.domain : "";
    isBusiness = checked.isBusiness;
  }

  let duplicateError: string | null = null;
  let duplicateStatus = 409;
  let created: ProductLaunch | null = null;

  const now = Date.now();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const WEEK_MS = 7 * DAY_MS;

  await updateDoc<ProductLaunchStore>(
    DOC,
    { launches: cloneSeeds(), seededHnFeedV1: true },
    (store) => {
      store.launches = mergeSeedsIfNeeded(store);
      store.seededHnFeedV1 = true;

      // Preserve 1 flagship product launch per business email for "show" posts.
      if (
        postType === "show" &&
        isBusiness &&
        store.launches.some(
          (item) => (item.postType ?? "show") === "show" && item.founderEmail === posterEmail,
        )
      ) {
        duplicateError =
          "This business email already has a product launch listed (limit: 1 product launch per business email; you can still share links or Ask NI discussions).";
        duplicateStatus = 409;
        return store;
      }

      // Prevent rapid spam: max 5 community posts per 24h per email.
      const recentByPoster = store.launches.filter(
        (item) => item.founderEmail === posterEmail && now - item.createdAt < DAY_MS,
      ).length;
      if (recentByPoster >= 5) {
        duplicateError = "Daily posting limit reached (5 posts per 24 hours per email).";
        duplicateStatus = 429;
        return store;
      }

      // Duplicate URL check within 7 days (HN-style URL dedup).
      if (
        productUrl &&
        store.launches.some(
          (item) =>
            item.productUrl &&
            item.productUrl.replace(/\/+$/, "").toLowerCase() ===
              productUrl.replace(/\/+$/, "").toLowerCase() &&
            now - item.createdAt < WEEK_MS,
        )
      ) {
        duplicateError = "This URL was already posted recently — upvote or join the existing discussion thread.";
        duplicateStatus = 409;
        return store;
      }

      const id = makeLaunchId(productName, `${posterEmail}:${now}`);
      const launch: ProductLaunch = {
        id,
        postType,
        productName,
        tagline,
        description,
        productUrl,
        category,
        founderName,
        founderEmail: posterEmail,
        companyDomain: posterDomain,
        verifiedDomain: isBusiness,
        votes: 1,
        voterIpHashes: [hashVoterIp(id, submitterIp)],
        comments: [],
        createdAt: now,
      };
      store.launches.unshift(launch);
      created = launch;
      return store;
    },
  );

  if (duplicateError) {
    return { ok: false, status: duplicateStatus, error: duplicateError };
  }
  if (!created) {
    return { ok: false, status: 500, error: "Could not save your post." };
  }
  return { ok: true, launch: toPublicLaunch(created, submitterIp, now) };
}

export type VoteLaunchResult =
  | { ok: true; alreadyVoted: false; votes: number }
  | { ok: false; alreadyVoted: boolean; status: number; votes?: number; error: string };

export async function voteProductLaunch(id: string, voterIp: string): Promise<VoteLaunchResult> {
  const cleanId = id.trim();
  if (!cleanId) return { ok: false, alreadyVoted: false, status: 400, error: "Invalid post id." };

  let outcome: VoteLaunchResult = {
    ok: false,
    alreadyVoted: false,
    status: 404,
    error: "Post not found.",
  };

  await updateDoc<ProductLaunchStore>(
    DOC,
    { launches: cloneSeeds(), seededHnFeedV1: true },
    (store) => {
      store.launches = mergeSeedsIfNeeded(store);
      store.seededHnFeedV1 = true;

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
          error: "Your IP has already upvoted this post (limit: 1 vote per IP).",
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

export type AddLaunchCommentResult =
  | { ok: true; comment: LaunchComment; commentCount: number }
  | { ok: false; status: number; error: string };

export async function addLaunchComment(
  launchId: string,
  input: { author: unknown; email?: unknown; text: unknown },
): Promise<AddLaunchCommentResult> {
  const cleanId = launchId.trim();
  if (!cleanId) return { ok: false, status: 400, error: "Invalid thread id." };

  const author = normalizeName(input.author);
  if (!author) {
    return { ok: false, status: 400, error: "Please enter your name or handle (2–80 characters)." };
  }

  const text = cleanBodyText(input.text, 2, 1200);
  if (!text) {
    return { ok: false, status: 400, error: "Comment must be 2–1200 characters." };
  }

  const safety = checkContentSafety({ author, text });
  if (!safety.ok) {
    return {
      ok: false,
      status: 400,
      error: "Comment blocked by community safety filter: adult, NSFW, or prohibited content is not allowed.",
    };
  }

  const mod = moderateText(text.slice(0, 600));
  if (mod.status === "removed") {
    return {
      ok: false,
      status: 400,
      error: "Comment blocked by moderation rules.",
    };
  }

  let companyDomain: string | undefined;
  if (typeof input.email === "string" && input.email.trim()) {
    const biz = isBusinessEmail(input.email);
    if (biz.ok) companyDomain = biz.domain;
  }

  let result: AddLaunchCommentResult = { ok: false, status: 404, error: "Discussion thread not found." };
  const now = Date.now();

  await updateDoc<ProductLaunchStore>(
    DOC,
    { launches: cloneSeeds(), seededHnFeedV1: true },
    (store) => {
      store.launches = mergeSeedsIfNeeded(store);
      store.seededHnFeedV1 = true;

      const target = store.launches.find((item) => item.id === cleanId);
      if (!target) return store;

      target.comments ??= [];
      const commentId = `c-${now.toString(36)}-${createHash("sha256")
        .update(`${cleanId}:${author}:${text}:${now}`)
        .digest("hex")
        .slice(0, 6)}`;
      const comment: LaunchComment = {
        id: commentId,
        author,
        ...(companyDomain ? { companyDomain } : {}),
        text,
        createdAt: now,
        status: "approved",
      };
      target.comments.push(comment);
      if (target.comments.length > 300) {
        target.comments = target.comments.slice(-300);
      }
      result = {
        ok: true,
        comment,
        commentCount: approvedComments(target).length,
      };
      return store;
    },
  );

  return result;
}

/** Admin moderation: remove an entire post or hide a single comment. */
export async function deleteLaunchItemAdmin(
  launchId: string,
  commentId?: string,
): Promise<boolean> {
  const cleanId = launchId.trim();
  if (!cleanId) return false;
  let changed = false;

  await updateDoc<ProductLaunchStore>(
    DOC,
    { launches: cloneSeeds(), seededHnFeedV1: true },
    (store) => {
      store.launches = mergeSeedsIfNeeded(store);
      store.seededHnFeedV1 = true;

      if (commentId) {
        const post = store.launches.find((l) => l.id === cleanId);
        const comment = post?.comments?.find((c) => c.id === commentId);
        if (comment && comment.status !== "removed") {
          comment.status = "removed";
          changed = true;
        }
        return store;
      }

      const before = store.launches.length;
      store.launches = store.launches.filter((l) => l.id !== cleanId);
      changed = store.launches.length !== before;
      return store;
    },
  );

  return changed;
}
