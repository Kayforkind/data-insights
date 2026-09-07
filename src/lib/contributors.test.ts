import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contributorFor,
  contributorForCategories,
  contributorById,
  ALL_CONTRIBUTORS,
} from "./contributors";
import { NEWS_CATEGORIES } from "./categories";

test("every news category resolves to a complete contributor persona", () => {
  for (const { id } of NEWS_CATEGORIES) {
    const c = contributorFor(id);
    assert.ok(c.name.length > 2, `${id}: missing name`);
    assert.ok(c.role.length > 2, `${id}: missing role`);
    assert.ok(c.bio.length > 20, `${id}: thin bio`);
    assert.ok(c.signature.length > 5, `${id}: missing signature phrase`);
    assert.ok(c.voice.length > 3, `${id}: missing voice`);
    assert.match(c.accent, /^#[0-9a-fA-F]{6}$/, `${id}: bad accent`);
    assert.equal(c.category, id);
  }
});

test("an uncategorized story falls back to the Other persona", () => {
  const fallback = contributorFor(undefined);
  assert.equal(fallback.category, "Other");
  const alsoFallback = contributorForCategories([]);
  assert.equal(alsoFallback.category, "Other");
});

test("primary category drives the persona selection", () => {
  const c = contributorForCategories(["Gaming", "Software & Dev"]);
  assert.equal(c.category, "Gaming");
});

test("person ids are unique across the roster", () => {
  const ids = ALL_CONTRIBUTORS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("contributorById resolves and returns undefined for unknown ids", () => {
  assert.ok(contributorById(ALL_CONTRIBUTORS[0].id));
  assert.equal(contributorById("nobody"), undefined);
});
