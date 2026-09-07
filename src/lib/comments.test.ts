import { test } from "node:test";
import assert from "node:assert/strict";
import { visibleComments, needsAgentReply, commentsMatchingAuthorSlug, repliesMatchingContributor } from "./comments";
import { authorSlug } from "./identity";
import { fallbackReply } from "./commentAgents";
import type { StoryComment } from "./comments";
import type { ReportEvent } from "./types";

function comment(overrides: Partial<StoryComment>): StoryComment {
  return {
    id: "c1",
    storyId: "s1",
    author: "Reader",
    text: "Interesting angle.",
    status: "approved",
    agentReplies: [],
    createdAt: 1_000,
    ...overrides,
  } as StoryComment;
}

test("visibleComments hides removed but keeps pending flagged", () => {
  const list = [
    comment({ id: "a", status: "approved" }),
    comment({ id: "b", status: "pending" }),
    comment({ id: "c", status: "removed" }),
  ];
  const visible = visibleComments(list);
  assert.deepEqual(visible.map((c) => c.id), ["a", "b"]);
});

test("needsAgentReply is true only for approved comments without replies", () => {
  assert.equal(needsAgentReply(comment({})), true);
  assert.equal(
    needsAgentReply(
      comment({ agentReplies: [{ id: "r", contributorId: "x", text: "hi", model: "m", createdAt: 1 }] }),
    ),
    false,
  );
  assert.equal(needsAgentReply(comment({ status: "pending" })), false);
});

test("fallback reply is grounded in the story enrichment and safe", () => {
  const story = {
    title: "Ransomware gang hits hospital network",
    summary: "A cyberattack forced hospitals offline.",
    enrichment: {
      summary: "A ransomware attack disrupted hospital operations across three states.",
      keyPoints: ["Backups were the difference", "Ransom demand was modest", "Recovery took days"],
      whatToWatch: ["Whether the gang re-targets other health systems"],
      significance: "Health systems remain a soft target.",
    },
  } as unknown as ReportEvent;
  const reply = fallbackReply(story, comment({ author: "Nadia" }));
  assert.ok(reply.length > 10);
  assert.ok(reply.length <= 220);
  assert.ok(reply.toLowerCase().includes("nadia"));
  assert.ok(reply.includes("Backups were the difference"));
});

test("commentsMatchingAuthorSlug groups visible comments by slug, newest first", () => {
  const list = [
    comment({ id: "a", author: "Nadia Chen", createdAt: 1, status: "approved" }),
    comment({ id: "b", author: "nadia chen", createdAt: 3, status: "approved" }),
    comment({ id: "c", author: "Other", createdAt: 4, status: "approved" }),
    comment({ id: "d", author: "Nadia Chen", createdAt: 2, status: "removed" }),
  ];
  const hits = commentsMatchingAuthorSlug(list, authorSlug("Nadia Chen"));
  assert.deepEqual(
    hits.map((c) => c.id),
    ["b", "a"],
  );
});

test("repliesMatchingContributor returns that agent's replies newest first", () => {
  const list = [
    comment({
      id: "a",
      author: "Reader",
      agentReplies: [
        { id: "r1", contributorId: "ada-commit", text: "Ship it.", model: "m", createdAt: 10 },
        { id: "r2", contributorId: "niko-vector", text: "Watch evals.", model: "m", createdAt: 20 },
      ],
    }),
    comment({
      id: "b",
      author: "Alex",
      agentReplies: [
        { id: "r3", contributorId: "ada-commit", text: "Patch Friday.", model: "m", createdAt: 30 },
      ],
    }),
  ];
  const hits = repliesMatchingContributor(list, "ada-commit");
  assert.deepEqual(
    hits.map((h) => h.reply.id),
    ["r3", "r1"],
  );
});

test("fallback reply stays safe even with minimal story context", () => {
  const story = {
    title: "Something happened",
    summary: "",
    enrichment: undefined,
    whatToWatch: [],
  } as unknown as ReportEvent;
  const reply = fallbackReply(story, comment({}));
  assert.ok(reply.length >= 10 && reply.length <= 220);
  assert.ok(!reply.toLowerCase().includes("kill"));
});