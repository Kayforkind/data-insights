import type { ReportEvent } from "./types";
import type { StoryComment } from "./comments";
import { chatJSON } from "./enrich";
import { contributorForCategories, contributorById } from "./contributors";
import { isSafeReply } from "./moderation";
import { addAgentReply, needsAgentReply, readCommentsForStory } from "./comments";
import { distillStoryBrief } from "./storyBrief";

/**
 * Comment agents: house contributors reply to reader comments.
 *
 * Each story's primary contributor (the same persona who wrote the editorial
 * assessment) answers in character — short, concrete, grounded in the story
 * and the comment thread. Every draft passes `isSafeReply` before it is
 * persisted; a bad draft is discarded and replaced by a curated fallback, so
 * moderation is enforced at write time, not just generation.
 */

const MAX_REPLY_CHARS = 220;

interface RawReply {
  reply?: unknown;
}

function asString(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function conversationContext(comment: StoryComment): string {
  const lines: string[] = [];
  for (const reply of comment.agentReplies) {
    const who = contributorById(reply.contributorId)?.name ?? "Editor";
    lines.push(`Editor (${who}): ${reply.text}`);
  }
  lines.push(`Reader (${comment.author}): ${comment.text}`);
  return lines.join("\n");
}

function storyContext(story: ReportEvent): string {
  const e = story.enrichment;
  const d = distillStoryBrief(story).dissection;
  return [
    `Headline: ${story.title}`,
    e?.summary ? `Assessment: ${e.summary.slice(0, 300)}` : `Our dek: ${story.summary.slice(0, 300)}`,
    e?.keyPoints?.length ? `Key points: ${e.keyPoints.slice(0, 3).join(" | ").slice(0, 300)}` : null,
    e?.significance ? `Why it matters: ${e.significance.slice(0, 240)}` : null,
    `Dissection (${d.lens}) — Friction: ${d.frictionPoint.slice(0, 180)} | Affected: ${d.affectedGroup.slice(0, 140)}`,
    `Risk/Safety vector: ${d.riskOrSafetyVector.slice(0, 180)} | Builder opening: ${d.bestIdeaWedge.slice(0, 180)}`,
    e?.whatToWatch?.length ? `Signals to watch: ${e.whatToWatch.slice(0, 2).join(" | ").slice(0, 240)}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Deterministic fallback: a safe, story-grounded reply assembled from the
 * assessment itself. Never toxic, never fabricated — always short.
 * Exported for tests.
 */
export function fallbackReply(story: ReportEvent, comment: StoryComment): string {
  const e = story.enrichment;
  const spark = e?.keyPoints?.[0] ?? story.whatToWatch[0] ?? e?.summary?.slice(0, 120);
  const watch = e?.whatToWatch?.[0];
  const base = `Good point${comment.author !== "Reader" ? `, ${comment.author}` : ""}. `;
  if (spark) {
    const reply = `${base}On this story the signal I'd carry is: ${spark.slice(0, 140)}.`;
    return reply.slice(0, MAX_REPLY_CHARS);
  }
  if (watch) {
    const reply = `${base}What I'm watching next: ${watch.slice(0, 140)}.`;
    return reply.slice(0, MAX_REPLY_CHARS);
  }
  return `${base}There's more in the assessment above — the "why it matters" section covers exactly this.`;
}

/**
 * Generate (and persist) one agent reply for a comment, unless it already has
 * one. Returns the persisted reply, or null when the comment isn't replyable.
 */
export async function ensureAgentReply(
  story: ReportEvent,
  comment: StoryComment,
): Promise<{ reply: { id: string; contributorId: string; text: string; model: string; createdAt: number }; comment: StoryComment } | null> {
  if (!needsAgentReply(comment)) return null;

  const contributor = contributorForCategories(story.categories);
  const userPrompt = [
    storyContext(story),
    "",
    "Reader comment thread (most recent last):",
    conversationContext(comment),
    "",
    `You are ${contributor.name}, ${contributor.role}. Voice: ${contributor.voice}. Signature: "${contributor.signature}".`,
    "Reply to the READER'S latest comment in 1-3 short sentences (under 200 characters total).",
    "Be concise, specific, grounded in this story — never invent facts. Acknowledge their point, then add one useful signal or a sharp question. No hype, no toxicity, no markdown.",
  ].join("\n");

  const out = await chatJSON<RawReply>(
    [
      "You are a newsroom comment moderator-editor replying as one named house contributor.",
      "Respond with ONLY compact JSON: {\"reply\":\"your short reply\"}",
      "The reply must be under 200 characters, in the contributor's voice, grounded in the story, and safe for a public comment section.",
    ].join(" "),
    userPrompt,
    {
      maxTokens: 120,
      temperature: 0.7,
      validate: (parsed) => {
        const text = asString(parsed.reply, MAX_REPLY_CHARS);
        return text.length >= 10 && text.length <= MAX_REPLY_CHARS && isSafeReply(text);
      },
    },
  );

  const draft = out ? asString(out.data.reply, MAX_REPLY_CHARS) : null;
  // Safety is enforced twice: the gate above, and again here for the fallback.
  const text = draft && isSafeReply(draft) ? draft : fallbackReply(story, comment);
  const persisted = await addAgentReply(story.id, comment.id, {
    contributorId: contributor.id,
    text,
    model: draft ? out!.model : "deterministic",
  });
  if (!persisted) return null;
  const reply = persisted.agentReplies[persisted.agentReplies.length - 1];
  return { reply, comment: persisted };
}

/**
 * Kick off replies for every approved comment that still needs one.
 * Used after a new comment lands and by the on-demand reply endpoint.
 * Returns how many replies were written in this pass.
 */
export async function replyToPendingComments(story: ReportEvent): Promise<number> {
  const comments = await readCommentsForStory(story.id);
  let made = 0;
  for (const comment of comments) {
    if (!needsAgentReply(comment)) continue;
    try {
      const result = await ensureAgentReply(story, comment);
      if (result) made += 1;
    } catch {
      // keep going — remaining comments retry on the next pass
    }
  }
  return made;
}