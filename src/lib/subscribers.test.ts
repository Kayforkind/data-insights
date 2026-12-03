import { test } from "node:test";
import assert from "node:assert/strict";
import { ICP_TAGS, normalizeEmail, normalizeTags } from "./subscribers";

test("normalizeEmail accepts real addresses and trims them", () => {
  assert.equal(normalizeEmail("  Reader@Example.COM "), "reader@example.com");
  assert.equal(normalizeEmail("first.last+tag@sub.example.co.uk"), "first.last+tag@sub.example.co.uk");
  assert.equal(normalizeEmail("a_b-c@example.io"), "a_b-c@example.io");
});

test("normalizeEmail rejects what it cannot deliver to", () => {
  for (const bad of [
    "",
    "   ",
    "no-at-sign",
    "two@@example.com",
    "@example.com",
    "trailing@",
    "spaced out@example.com",
    "reader@localhost",
    "reader@example",
    "reader@example..com",
    "reader@example.com.",
    "someone@example.test",
    "someone@host.invalid",
    `${"a".repeat(65)}@example.com`,
    `${"a".repeat(250)}@example.com`,
  ]) {
    assert.equal(normalizeEmail(bad), null, JSON.stringify(bad));
  }
});

test("normalizeTags keeps known desks only, in canonical order", () => {
  assert.deepEqual(normalizeTags(["security", "AI Infrastructure"]), [
    "AI infrastructure",
    "Security",
  ]);
  assert.deepEqual(normalizeTags(["security", "security", "nonsense"]), ["Security"]);
  assert.deepEqual(normalizeTags("Security"), []);
  assert.deepEqual(normalizeTags(undefined), []);
  assert.equal(ICP_TAGS.length, 8);
});
