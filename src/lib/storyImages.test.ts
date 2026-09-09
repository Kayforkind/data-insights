import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackBrief, writeImageBrief } from "./storyImages";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "test-1",
    source: "hackernews",
    title: "New chip fabrication process doubles transistor density",
    url: "https://example.com/story",
    publishedAt: Date.now(),
    who: "Researchers",
    what: "A new fabrication process",
    when: "today",
    where: "lab",
    why: "denser chips",
    how: "new lithography",
    summary: "Researchers demonstrated a new fabrication process.",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: [],
    categories: ["AI"],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// fallbackBrief — the deterministic art direction
// ---------------------------------------------------------------------------

test("fallbackBrief: produces usable art direction from the story itself", () => {
  const brief = fallbackBrief(story());
  assert.ok(brief.imagePrompt.length >= 60, "prompt should be substantive");
  assert.ok(brief.alt && brief.alt.length >= 10, "alt should be a real sentence");
  // Hard prohibitions must always be present.
  assert.match(brief.imagePrompt, /no text/i);
  assert.match(brief.imagePrompt, /no real faces/i);
  assert.match(brief.imagePrompt, /no real logos/i);
  // Story-specific: the category and headline shape the brief.
  assert.match(brief.imagePrompt, /AI/);
  assert.match(brief.imagePrompt, /transistor density/i);
});

test("fallbackBrief: tolerates missing category", () => {
  const brief = fallbackBrief(story({ categories: undefined }));
  assert.ok(brief.imagePrompt.length >= 60);
  assert.match(brief.imagePrompt, /Technology/);
});

// ---------------------------------------------------------------------------
// writeImageBrief — LLM path with quality gate
// ---------------------------------------------------------------------------

test("writeImageBrief: returns deterministic brief when the LLM chain is down", async () => {
  // No providers configured in the test environment → chatJSON returns null
  // → the deterministic fallback must still yield usable instructions.
  const brief = await writeImageBrief(story());
  assert.ok(brief.imagePrompt.length >= 60);
  assert.ok(brief.alt && brief.alt.length >= 10);
});

test("writeImageBrief: brief is story-specific, not generic boilerplate", async () => {
  const a = await writeImageBrief(story({ title: "Chip fabrication breakthrough" }));
  const b = await writeImageBrief(story({ title: "City bans gasoline scooters downtown" }));
  assert.notEqual(a.imagePrompt, b.imagePrompt, "briefs must differ per story");
});
