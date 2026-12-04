import type { ModerationStatus } from "./moderation";
import { authorSlug } from "./identity";
import { readDoc, writeDoc } from "./storage";
import { extractCanonicalStoryId } from "./storySlug";

/**
 * Persistent comment store: one JSON file, comments keyed by story id.
 * Each comment carries a moderation status and an (optional) list of agent
 * replies from the house contributors. Append-only per story; removed
 * comments are hidden by readers but kept for the moderation record.
 */

export interface AgentReply {
  id: string;
  contributorId: string;
  text: string;
  model: string;
  createdAt: number;
}

export interface StoryComment {
  id: string;
  storyId: string;
  author: string;
  text: string;
  status: ModerationStatus;
  moderationReason?: string;
  agentReplies: AgentReply[];
  createdAt: number;
}

const COMMENTS_DOC = "comments.json";
const MAX_COMMENTS_PER_STORY = 500;

let queue: Promise<unknown> = Promise.resolve();

function shortId(seed: string): string {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  return `${Date.now().toString(36)}-${Math.abs(h).toString(36).slice(0, 6)}`;
}

async function readAll(): Promise<Record<string, StoryComment[]>> {
  return (await readDoc<Record<string, StoryComment[]>>(COMMENTS_DOC)) ?? {};
}

async function writeAll(store: Record<string, StoryComment[]>): Promise<void> {
  await writeDoc(COMMENTS_DOC, store);
}

export async function readCommentsForStory(storyIdOrSlug: string): Promise<StoryComment[]> {
  const storyId = extractCanonicalStoryId(storyIdOrSlug);
  if (!/^[a-z0-9-]+$/i.test(storyId)) return [];
  const store = await readAll();
  return (store[storyId] ?? []).slice().sort((a, b) => a.createdAt - b.createdAt);
}

/** A comment is visible if approved, or pending-but-flagged (awaiting review). */
export function visibleComments(comments: StoryComment[]): StoryComment[] {
  return comments.filter((c) => c.status === "approved" || c.status === "pending");
}

export async function addComment(
  storyIdOrSlug: string,
  author: string,
  text: string,
  status: ModerationStatus,
  moderationReason?: string,
): Promise<StoryComment> {
  const storyId = extractCanonicalStoryId(storyIdOrSlug);
  if (!/^[a-z0-9-]+$/i.test(storyId)) throw new Error("invalid story id");
  const comment: StoryComment = {
    id: shortId(`${storyId}:${text}:${Date.now()}`),
    storyId,
    author: author.trim().slice(0, 40) || "Reader",
    text: text.trim().slice(0, 600),
    status,
    moderationReason,
    agentReplies: [],
    createdAt: Date.now(),
  };
  const run = queue.then(async () => {
    const store = await readAll();
    const list = store[storyId] ?? [];
    list.push(comment);
    store[storyId] = list.slice(-MAX_COMMENTS_PER_STORY);
    await writeAll(store);
    return comment;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function addAgentReply(
  storyId: string,
  commentId: string,
  reply: Omit<AgentReply, "id" | "createdAt">,
): Promise<StoryComment | null> {
  const run = queue.then(async () => {
    const store = await readAll();
    const list = store[storyId] ?? [];
    const comment = list.find((c) => c.id === commentId);
    if (!comment || comment.status !== "approved") return null;
    comment.agentReplies.push({
      ...reply,
      id: shortId(`${commentId}:${reply.contributorId}:${Date.now()}`),
      createdAt: Date.now(),
    });
    await writeAll(store);
    return comment;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Whether a comment still needs an agent reply (approved, none yet). */
export function needsAgentReply(comment: StoryComment): boolean {
  return comment.status === "approved" && comment.agentReplies.length === 0;
}

export async function commentCount(): Promise<number> {
  const store = await readAll();
  return Object.values(store).reduce((n, list) => n + list.length, 0);
}

/** Flatten every story's comments (including removed) for profile indexes. */
export async function readAllComments(): Promise<StoryComment[]> {
  const store = await readAll();
  return Object.values(store).flat();
}

export function commentsMatchingAuthorSlug(
  comments: StoryComment[],
  slug: string,
): StoryComment[] {
  return visibleComments(comments)
    .filter((c) => authorSlug(c.author) === slug)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function commentsByAuthorSlug(slug: string): Promise<StoryComment[]> {
  return commentsMatchingAuthorSlug(await readAllComments(), slug);
}

export function repliesMatchingContributor(
  comments: StoryComment[],
  contributorId: string,
): { comment: StoryComment; reply: AgentReply }[] {
  const out: { comment: StoryComment; reply: AgentReply }[] = [];
  for (const comment of visibleComments(comments)) {
    for (const reply of comment.agentReplies) {
      if (reply.contributorId === contributorId) out.push({ comment, reply });
    }
  }
  return out.sort((a, b) => b.reply.createdAt - a.reply.createdAt);
}

export async function repliesByContributor(
  contributorId: string,
): Promise<{ comment: StoryComment; reply: AgentReply }[]> {
  return repliesMatchingContributor(await readAllComments(), contributorId);
}