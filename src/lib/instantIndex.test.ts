import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterCanonicalUrls,
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  pingWebSubHub,
  pushIndexNow,
  readIndexLedger,
  WEBSUB_HUB_URL,
  type FetchLike,
} from "./instantIndex";
import { memoryKvDocStore, setDocStore } from "./storage";

test("filterCanonicalUrls keeps canonical https URLs on allowed host and blocks private/search routes", () => {
  const out = filterCanonicalUrls(
    [
      "https://insights.navigatorslab.com/",
      "https://insights.navigatorslab.com/story/abc123#comments",
      "https://insights.navigatorslab.com/story/abc123",
      "https://insights.navigatorslab.com/admin/subscribers",
      "https://insights.navigatorslab.com/api/health",
      "https://insights.navigatorslab.com/search?q=ai",
      "https://other.example.com/story/abc123",
      "http://insights.navigatorslab.com/story/insecure",
      "not-a-url",
    ],
    "insights.navigatorslab.com",
  );

  assert.deepEqual(out, [
    "https://insights.navigatorslab.com/",
    "https://insights.navigatorslab.com/story/abc123",
  ]);
});

test("pushIndexNow submits valid JSON payload, deduplicates via ledger, and refreshes hub URLs after 4h", async () => {
  setDocStore(memoryKvDocStore());

  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const mockFetch: FetchLike = async (input, init) => {
    calls.push({
      url: input,
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
    });
    return new Response("", { status: 202 });
  };

  const t0 = 1_700_000_000_000;
  const first = await pushIndexNow(
    [
      "https://insights.navigatorslab.com/",
      "https://insights.navigatorslab.com/story/s1",
    ],
    { host: "insights.navigatorslab.com", now: t0, fetchImpl: mockFetch, note: "test-1" },
  );

  assert.equal(first.ok, true);
  assert.equal(first.submitted, 2);
  assert.equal(first.status, 202);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, INDEXNOW_ENDPOINT);
  assert.equal(calls[0].body.host, "insights.navigatorslab.com");
  assert.equal(calls[0].body.key, INDEXNOW_KEY);
  assert.equal(
    calls[0].body.keyLocation,
    `https://insights.navigatorslab.com/${INDEXNOW_KEY}.txt`,
  );

  // Repeating 10 minutes later should skip both URLs and make zero HTTP requests.
  const second = await pushIndexNow(
    [
      "https://insights.navigatorslab.com/",
      "https://insights.navigatorslab.com/story/s1",
    ],
    {
      host: "insights.navigatorslab.com",
      now: t0 + 10 * 60_000,
      fetchImpl: mockFetch,
      note: "test-2",
    },
  );
  assert.equal(second.submitted, 0);
  assert.equal(second.skipped, 2);
  assert.equal(calls.length, 1);

  // After 5 hours, the hub URL (`/`) refreshes while `/story/s1` stays deduped.
  const third = await pushIndexNow(
    [
      "https://insights.navigatorslab.com/",
      "https://insights.navigatorslab.com/story/s1",
      "https://insights.navigatorslab.com/story/s2",
    ],
    {
      host: "insights.navigatorslab.com",
      now: t0 + 5 * 3_600_000,
      fetchImpl: mockFetch,
      note: "test-3",
    },
  );
  assert.equal(third.ok, true);
  assert.equal(third.submitted, 2);
  assert.equal(third.skipped, 1);
  assert.deepEqual(calls[1].body.urlList, [
    "https://insights.navigatorslab.com/",
    "https://insights.navigatorslab.com/story/s2",
  ]);

  const summary = await readIndexLedger();
  assert.equal(summary.trackedUrls, 3);
  assert.equal(summary.totalSubmitted, 4);
  assert.equal(summary.lastIndexNowStatus, 202);
});

test("pushIndexNow never throws on network error and does not mark failed URLs as pushed", async () => {
  setDocStore(memoryKvDocStore());

  const failingFetch: FetchLike = async () => {
    throw new Error("socket hang up");
  };

  const res = await pushIndexNow(["https://insights.navigatorslab.com/story/fail-1"], {
    host: "insights.navigatorslab.com",
    fetchImpl: failingFetch,
  });
  assert.equal(res.ok, false);
  assert.equal(res.submitted, 0);
  assert.equal(res.status, null);
  assert.match(res.error ?? "", /socket hang up/);

  const summary = await readIndexLedger();
  assert.equal(summary.trackedUrls, 0);
});

test("pingWebSubHub posts form-encoded publish notification and records status", async () => {
  setDocStore(memoryKvDocStore());

  let seenUrl = "";
  let seenBody = "";
  const mockFetch: FetchLike = async (input, init) => {
    seenUrl = input;
    seenBody = String(init?.body ?? "");
    return new Response(null, { status: 204 });
  };

  const res = await pingWebSubHub("https://insights.navigatorslab.com/feed.xml", {
    fetchImpl: mockFetch,
  });
  assert.equal(res.ok, true);
  assert.equal(res.status, 204);
  assert.equal(seenUrl, WEBSUB_HUB_URL);
  assert.equal(
    seenBody,
    "hub.mode=publish&hub.url=https%3A%2F%2Finsights.navigatorslab.com%2Ffeed.xml",
  );

  const summary = await readIndexLedger();
  assert.equal(summary.lastWebSubStatus, 204);
});

test("pushIndexNow backs off for 6h after HTTP 429 unless force is set", async () => {
  setDocStore(memoryKvDocStore());

  let callCount = 0;
  let nextStatus = 429;
  const mockFetch: FetchLike = async () => {
    callCount += 1;
    return new Response("", { status: nextStatus });
  };

  const t0 = 1_750_000_000_000;
  const first = await pushIndexNow(["https://insights.navigatorslab.com/story/rl-1"], {
    host: "insights.navigatorslab.com",
    now: t0,
    fetchImpl: mockFetch,
  });
  assert.equal(first.ok, false);
  assert.equal(first.status, 429);
  assert.equal(callCount, 1);

  const ledgerAfter429 = await readIndexLedger();
  assert.equal(ledgerAfter429.rateLimitedUntil, t0 + 6 * 3_600_000);

  // Within cooldown, non-forced calls should skip hitting upstream IndexNow.
  const skipped = await pushIndexNow(["https://insights.navigatorslab.com/story/rl-2"], {
    host: "insights.navigatorslab.com",
    now: t0 + 30 * 60_000,
    fetchImpl: mockFetch,
  });
  assert.equal(skipped.ok, false);
  assert.equal(skipped.status, 429);
  assert.equal(skipped.submitted, 0);
  assert.equal(skipped.skipped, 1);
  assert.equal(callCount, 1);

  // Explicit force bypasses cooldown and clears rateLimitedUntil on HTTP 202.
  nextStatus = 202;
  const forced = await pushIndexNow(["https://insights.navigatorslab.com/story/rl-2"], {
    host: "insights.navigatorslab.com",
    now: t0 + 31 * 60_000,
    force: true,
    fetchImpl: mockFetch,
  });
  assert.equal(forced.ok, true);
  assert.equal(forced.status, 202);
  assert.equal(callCount, 2);

  const ledgerAfterSuccess = await readIndexLedger();
  assert.equal(ledgerAfterSuccess.rateLimitedUntil, null);
});
