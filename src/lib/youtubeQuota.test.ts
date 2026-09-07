import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DAILY_QUOTA,
  QUOTA_COSTS,
  quotaDayKey,
  quotaMode,
  quotaSnapshot,
  recordQuota,
} from "./youtubeQuota";

test("quotaDayKey is the ISO date", () => {
  assert.match(quotaDayKey(new Date("2026-09-02T10:00:00Z")), /^2026-09-02/);
});

test("recordQuota multiplies by cost and accumulates", async () => {
  const before = await quotaSnapshot();
  const day = await recordQuota("commentThreads", 5);
  assert.equal(day.commentThreads, (before.day.commentThreads ?? 0) + 5);
  const day2 = await recordQuota("search", 1);
  assert.equal(day2.search, (before.day.search ?? 0) + QUOTA_COSTS.search);
});

test("quotaMode degrades at 80% and exhausts at 100%", async () => {
  const snap = await quotaSnapshot();
  // Whatever the ledger holds today, the mode must be consistent with usage.
  const used = snap.used;
  const expected = used >= DAILY_QUOTA ? "exhausted" : used >= DAILY_QUOTA * 0.8 ? "watchlist-only" : "full";
  assert.equal(snap.mode, expected);
  const mode = await quotaMode();
  assert.equal(mode, expected);
});
