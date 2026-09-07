import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPostedAt, formatPostedDate, postedDateTimeAttr } from "./dates";

const TS = Date.UTC(2026, 7, 28, 18, 46, 0); // 2026-08-28 18:46 UTC

test("formatPostedDate is a calendar date, never relative wording", () => {
  const out = formatPostedDate(TS);
  assert.match(out, /Aug/);
  assert.match(out, /28/);
  assert.match(out, /2026/);
  assert.equal(out.includes("ago"), false);
  assert.equal(out.includes("just now"), false);
});

test("formatPostedAt includes the clock time", () => {
  const out = formatPostedAt(TS);
  assert.match(out, /2026/);
  assert.match(out, /\d{1,2}:\d{2}/);
  assert.equal(out.includes("ago"), false);
});

test("invalid timestamps render as an em dash", () => {
  assert.equal(formatPostedDate(0), "—");
  assert.equal(formatPostedAt(Number.NaN), "—");
  assert.equal(postedDateTimeAttr(-1), "");
});

test("postedDateTimeAttr is an ISO timestamp", () => {
  assert.equal(postedDateTimeAttr(TS), new Date(TS).toISOString());
});
