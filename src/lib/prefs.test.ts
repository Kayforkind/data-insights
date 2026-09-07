import { test } from "node:test";
import assert from "node:assert/strict";
import { parseStoryLayout, layoutFromSearchParam, STORY_LAYOUTS } from "./prefs";

test("parseStoryLayout accepts the three board ids and defaults otherwise", () => {
  assert.equal(parseStoryLayout("edition"), "edition");
  assert.equal(parseStoryLayout("gallery"), "gallery");
  assert.equal(parseStoryLayout("digest"), "digest");
  assert.equal(parseStoryLayout(null), "edition");
  assert.equal(parseStoryLayout("masonry"), "edition");
});

test("layoutFromSearchParam reads the first query value", () => {
  assert.equal(layoutFromSearchParam("digest"), "digest");
  assert.equal(layoutFromSearchParam(["gallery", "edition"]), "gallery");
  assert.equal(layoutFromSearchParam(undefined), "edition");
});

test("STORY_LAYOUTS covers every parseable id", () => {
  assert.deepEqual(
    STORY_LAYOUTS.map((option) => option.id).sort(),
    ["digest", "edition", "gallery"],
  );
});
