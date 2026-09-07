import { test } from "node:test";
import assert from "node:assert/strict";
import { passesQualityGate } from "./enrich";
import type { StoryEnrichment } from "./types";

const good = {
  summary:
    "Two to three sentences of real analysis that adds up to more than sixty characters in total length.",
  keyPoints: ["First concrete takeaway", "Second concrete takeaway"],
};

test("quality gate accepts substantive, well-formed assessments", () => {
  assert.equal(passesQualityGate(good as Partial<StoryEnrichment>), true);
});

test("quality gate rejects summaries under 60 characters", () => {
  assert.equal(
    passesQualityGate({ ...good, summary: "Too short." } as Partial<StoryEnrichment>),
    false,
  );
});

test("quality gate requires at least two key points", () => {
  assert.equal(
    passesQualityGate({ ...good, keyPoints: ["only one"] } as Partial<StoryEnrichment>),
    false,
  );
  assert.equal(
    passesQualityGate({ ...good, keyPoints: [] } as Partial<StoryEnrichment>),
    false,
  );
});

test("quality gate rejects wrong-typed fields", () => {
  assert.equal(
    passesQualityGate({ ...good, significance: 42 } as unknown as Partial<StoryEnrichment>),
    false,
  );
});
