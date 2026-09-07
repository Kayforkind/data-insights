import { test } from "node:test";
import assert from "node:assert/strict";
import { recordAvailability, getUptimeHistory, getUptimePercent } from "./uptime";

// Order matters: these run sequentially, so assert the "no data" state
// before any recording happens in this process.
test("a source with no recorded checks reports null, never a fake percent", () => {
  assert.deepEqual(getUptimeHistory("verge"), []);
  assert.equal(getUptimePercent("verge"), null);
});

test("recordAvailability stores real per-run results", () => {
  recordAvailability(["hackernews", "verge"], ["reddit"]);
  const hn = getUptimeHistory("hackernews");
  assert.equal(hn.length, 1);
  assert.equal(hn[0].ok, true);
  // A source listed in `failed` is recorded as down; sources not in this run
  // are left untouched so ghost intake ids don't look like outages.
  assert.equal(getUptimeHistory("reddit")[0].ok, false);
  assert.equal(getUptimePercent("hackernews"), 100);
  assert.equal(getUptimePercent("reddit"), 0);
});

test("percent reflects the recorded mix over time", () => {
  // Self-computing expectation: whatever github's real mix is, one more
  // success shifts the percent to the exact rounded value.
  const prior = getUptimeHistory("github");
  const expected = Math.round(((prior.filter((r) => r.ok).length + 1) / (prior.length + 1)) * 100);
  recordAvailability(["github"], []);
  assert.equal(getUptimePercent("github"), expected);
  // ring buffer holds the last 30 checks
  for (let i = 0; i < 40; i++) recordAvailability(["github"], []);
  assert.equal(getUptimeHistory("github").length, 30);
  assert.equal(getUptimePercent("github"), 100);
});
