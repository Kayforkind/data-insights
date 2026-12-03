import { chatJSON } from "./enrich";
import { checkContentSafety } from "./contentSafety";

/**
 * Comment moderation.
 *
 * Two layers, both cheap:
 * 1. Deterministic rules (always on, no network): profanity/hate/slurs,
 *    URL spam, gibberish, shouting, contact-harvesting, length caps.
 * 2. LLM verdict (free-provider chain, only when deterministic passes):
 *    flags hate/harassment → removed, spam/off-topic → pending.
 *
 * The same `isSafeReply` gate protects agent responses: if the model draft
 * trips the deterministic rules, it is discarded and a curated fallback is
 * used instead. Moderation is deliberately conservative — unclear cases go
 * to "pending" (visible as awaiting review) rather than being silently shown.
 */

export type ModerationStatus = "approved" | "pending" | "removed";

export interface ModerationResult {
  status: ModerationStatus;
  reason?: string;
}

const MAX_TEXT = 600;
const MIN_TEXT = 2;

/** Blocklist: slurs, hate terms, harassment, and clear abuse. */
const BLOCKED_TERMS = [
  "nigger", "nigga", "faggot", "fag", "tranny", "retard", "kike", "spic",
  "chink", "coon", "gook", "wetback", "cunt", "rape you", "kill yourself",
  "kys", "die in a fire", "pedo", "child porn", "cp link", "heiling",
  "heil hitler", "white power", "14/88", "1488",
];

const URL_RE = /(https?:\/\/|www\.)\S+/gi;
const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const REPEATED_RE = /\b(\w{3,})\b(?:\s+\1){4,}/i; // same word 5+ times
const GIBBERISH_RE = /^(.)\1{6,}$/; // "aaaaaaa"
const PHONE_RE = /(?:\+?\d[\d\s-]{8,}\d)/;

export function moderateText(text: string): ModerationResult {
  const clean = text.trim();
  if (clean.length < MIN_TEXT) return { status: "removed", reason: "too short" };
  if (clean.length > MAX_TEXT) return { status: "removed", reason: "too long" };

  const lower = clean.toLowerCase();
  for (const term of BLOCKED_TERMS) {
    if (lower.includes(term)) return { status: "removed", reason: "prohibited language" };
  }

  const safety = checkContentSafety({ text: clean });
  if (!safety.ok) {
    return { status: "removed", reason: safety.reason };
  }

  const urls = (clean.match(URL_RE) ?? []).length;
  if (urls > 2) return { status: "pending", reason: "too many links" };
  if (EMAIL_RE.test(clean)) return { status: "pending", reason: "contact info removed" };
  if (PHONE_RE.test(clean)) return { status: "pending", reason: "contact info removed" };

  if (GIBBERISH_RE.test(clean)) return { status: "pending", reason: "looks like gibberish" };
  if (REPEATED_RE.test(clean)) return { status: "pending", reason: "repetitive" };

  // Shouting: mostly uppercase with real length.
  const letters = clean.replace(/[^a-z]/gi, "");
  const upper = clean.replace(/[^A-Z]/g, "");
  if (letters.length > 20 && upper.length / letters.length > 0.7) {
    return { status: "pending", reason: "excessive caps" };
  }

  return { status: "approved" };
}

interface ModerationVerdict {
  verdict?: unknown;
  reason?: unknown;
}

/**
 * LLM second pass (free-provider chain). Only called when the deterministic
 * rules already passed; a model failure never downgrades an approved comment
 * — it just leaves the deterministic verdict in place.
 */
export async function moderateWithLLM(text: string): Promise<ModerationResult | null> {
  const out = await chatJSON<ModerationVerdict>(
    [
      "You are a strict but fair comment moderator.",
      "Classify the comment, responding ONLY with compact JSON:",
      '{"verdict":"ok"|"spam"|"hate"|"harassment"|"adult"|"off-topic","reason":"short phrase"}',
      "Hate, harassment, and adult/NSFW/pornographic content are always removed. Spam and off-topic go to pending. Be conservative: when in doubt, say ok.",
    ].join(" "),
    `Comment: ${text.slice(0, 600)}`,
    {
      maxTokens: 80,
      temperature: 0,
      validate: (parsed) => {
        const v = String(parsed.verdict ?? "");
        return ["ok", "spam", "hate", "harassment", "adult", "off-topic"].includes(v);
      },
    },
  );
  if (!out) return null;
  const verdict = String(out.data.verdict);
  if (verdict === "hate" || verdict === "harassment" || verdict === "adult") {
    return { status: "removed", reason: String(out.data.reason ?? "prohibited language") };
  }
  if (verdict === "spam" || verdict === "off-topic") {
    return { status: "pending", reason: String(out.data.reason ?? verdict) };
  }
  return { status: "approved" };
}

/** Full moderation: deterministic, then LLM when the deterministic pass is ok. */
export async function moderateComment(text: string): Promise<ModerationResult> {
  const base = moderateText(text);
  if (base.status !== "approved") return base;
  const llm = await moderateWithLLM(text);
  return llm ?? base;
}

/**
 * Safety gate for AGENT replies: the model draft must not trip the
 * deterministic rules. Used before persisting any generated response, so a
 * misbehaving model can never post abuse. (LLM moderation of the reply is
 * redundant with the generation prompt's own gate, so deterministic only.)
 */
export function isSafeReply(text: string): boolean {
  const result = moderateText(text);
  return result.status === "approved";
}