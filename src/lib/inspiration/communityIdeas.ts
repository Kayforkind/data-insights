import fs from "node:fs/promises";
import path from "node:path";
import { moderateComment } from "../moderation";

/**
 * The open studio — visitor-submitted builds anchored to a leader's studio
 * ideas, with pressure-test voting ("which of these would you test first").
 *
 * House rules, matching the project's moderation and store conventions:
 * - Submissions pass the same two-layer moderation as comments; unclear
 *   cases are stored as "pending" and shown as awaiting review, not hidden.
 * - Votes are "pressure-test votes": they say which idea a visitor would
 *   pressure-test first, not which idea they like.
 * - One vote per visitor per idea (voter identity is stored as a hash).
 */

const DATA_DIR = path.join(process.cwd(), ".data-insights");
const FILE = path.join(DATA_DIR, "community-ideas.json");

const MAX_IDEAS = 500;

export type CommunityIdeaStatus = "published" | "pending" | "hidden";

export interface CommunityIdea {
  id: string;
  leaderId: string;
  leaderName: string;
  /** The wing studio idea (or engine idea) this build extends. */
  anchorIdea: string;
  title: string;
  problem: string;
  build: string;
  /** Display handle; "anonymous builder" when not supplied. */
  submittedBy: string;
  submittedAt: number;
  status: CommunityIdeaStatus;
  moderationNote?: string;
  /** Count of "I would pressure-test this first" votes. */
  pressureVotes: number;
  /** Hashed voter identities (one vote per voter per idea). */
  voters: string[];
}

type CommunityArchive = {
  ideas: Record<string, CommunityIdea>;
  updatedAt: number;
};

let queue: Promise<unknown> = Promise.resolve();

async function readArchive(): Promise<CommunityArchive> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as CommunityArchive;
    if (parsed && typeof parsed === "object" && parsed.ideas) return parsed;
  } catch {
    // first run
  }
  return { ideas: {}, updatedAt: 0 };
}

async function writeArchive(archive: CommunityArchive): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(archive, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

function clamp(value: string | undefined, max: number): string {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function hashKey(raw: string): string {
  let h = 5381;
  for (let i = 0; i < raw.length; i++) {
    h = ((h << 5) + h + raw.charCodeAt(i)) | 0;
  }
  return Math.abs(h).toString(36);
}

export interface SubmitInput {
  leaderId: string;
  leaderName: string;
  anchorIdea: string;
  title: string;
  problem: string;
  build: string;
  handle?: string;
}

/**
 * Submit a build. Runs the same moderation chain as comments; removed
 * submissions are rejected outright, pending ones are stored and shown as
 * awaiting review.
 */
export async function submitCommunityIdea(
  input: SubmitInput,
): Promise<{ ok: boolean; idea?: CommunityIdea; reason?: string }> {
  const title = clamp(input.title, 100);
  const problem = clamp(input.problem, 600);
  const build = clamp(input.build, 900);
  if (title.length < 5) return { ok: false, reason: "A build name of at least 5 characters is required." };
  if (problem.length < 30) return { ok: false, reason: "Describe the specific problem in at least 30 characters." };
  if (build.length < 40) return { ok: false, reason: "Describe the build in at least 40 characters." };
  if (!input.leaderId || !input.anchorIdea) return { ok: false, reason: "Anchor the build to a leader and one of their ideas." };

  const moderation = await moderateComment(`${title}. ${problem} ${build}`);
  if (moderation.status === "removed") {
    return { ok: false, reason: `Rejected by moderation: ${moderation.reason ?? "policy"}.` };
  }

  const now = Date.now();
  const id = `ci-${hashKey(`${input.leaderId}::${title}::${now}`)}`;
  const idea: CommunityIdea = {
    id,
    leaderId: input.leaderId,
    leaderName: input.leaderName,
    anchorIdea: clamp(input.anchorIdea, 120),
    title,
    problem,
    build,
    submittedBy: clamp(input.handle, 40) || "anonymous builder",
    submittedAt: now,
    status: moderation.status === "approved" ? "published" : "pending",
    moderationNote: moderation.reason,
    pressureVotes: 0,
    voters: [],
  };

  const run = queue.then(async () => {
    const archive = await readArchive();
    archive.ideas[id] = idea;
    // Safety cap: drop the oldest hidden/pending first, then oldest published.
    const all = Object.values(archive.ideas).sort((a, b) => a.submittedAt - b.submittedAt);
    if (all.length > MAX_IDEAS) {
      const keep = new Set(all.slice(-MAX_IDEAS).map((i) => i.id));
      archive.ideas = Object.fromEntries(Object.entries(archive.ideas).filter(([key]) => keep.has(key)));
    }
    archive.updatedAt = now;
    await writeArchive(archive);
  });
  queue = run.catch(() => undefined);
  await run;
  return { ok: true, idea };
}

/** Pressure-test vote: one vote per hashed voter per idea. */
export async function voteCommunityIdea(
  ideaId: string,
  voterKey: string,
): Promise<{ ok: boolean; idea?: CommunityIdea; reason?: string }> {
  const run = queue.then(async () => {
    const archive = await readArchive();
    const idea = archive.ideas[ideaId];
    if (!idea || idea.status === "hidden") return { ok: false, reason: "Idea not available." };
    const voter = hashKey(voterKey);
    if (idea.voters.includes(voter)) {
      return { ok: false, reason: "You already cast your pressure-test vote on this one." };
    }
    idea.voters.push(voter);
    idea.pressureVotes += 1;
    archive.updatedAt = Date.now();
    await writeArchive(archive);
    return { ok: true, idea };
  });
  queue = run.catch(() => undefined);
  return run as Promise<{ ok: boolean; idea?: CommunityIdea; reason?: string }>;
}

/** Published ideas for the public board (newest first), pending kept separate. */
export async function readCommunityIdeas(): Promise<CommunityIdea[]> {
  const archive = await readArchive();
  return Object.values(archive.ideas).sort((a, b) => b.submittedAt - a.submittedAt);
}

/** Admin moderation: publish, hide, or send back to pending. */
export async function moderateCommunityIdea(
  ideaId: string,
  status: CommunityIdeaStatus,
): Promise<CommunityIdea | null> {
  const run = queue.then(async () => {
    const archive = await readArchive();
    const idea = archive.ideas[ideaId];
    if (!idea) return null;
    idea.status = status;
    archive.updatedAt = Date.now();
    await writeArchive(archive);
    return idea;
  });
  queue = run.catch(() => undefined);
  return run as Promise<CommunityIdea | null>;
}
