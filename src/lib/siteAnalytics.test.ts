import test, { after } from "node:test";
import assert from "node:assert/strict";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";
import {
  classifyAnalyticsRoom,
  recordAnalyticsEvent,
  sanitizeReferrerHost,
  summarizeSiteAnalytics,
} from "./siteAnalytics";

after(() => {
  setDocStore(fileDocStore());
});

test("classifyAnalyticsRoom buckets public rooms and excludes admin/manager/api routes", () => {
  assert.equal(classifyAnalyticsRoom("/"), "/");
  assert.equal(classifyAnalyticsRoom("/trends"), "/trends");
  assert.equal(classifyAnalyticsRoom("/trends/cloudflare-post-quantum?geo=US"), "/trends/[key]");
  assert.equal(classifyAnalyticsRoom("/ideas"), "/ideas");
  assert.equal(classifyAnalyticsRoom("/launch/abc123"), "/launch");
  assert.equal(classifyAnalyticsRoom("/story/hn-12345?view=paper"), "/story/[id]");
  assert.equal(classifyAnalyticsRoom("/topics/ai"), "/topics/[topic]");
  assert.equal(classifyAnalyticsRoom("/privacy"), "/other");

  assert.equal(classifyAnalyticsRoom("/admin"), null);
  assert.equal(classifyAnalyticsRoom("/admin/manager"), null);
  assert.equal(classifyAnalyticsRoom("/manager"), null);
  assert.equal(classifyAnalyticsRoom("/api/telemetry"), null);
  assert.equal(classifyAnalyticsRoom("/_next/static/chunk.js"), null);
});

test("sanitizeReferrerHost strips www and filters self/invalid referrers to direct", () => {
  assert.equal(sanitizeReferrerHost(""), "direct");
  assert.equal(sanitizeReferrerHost(null), "direct");
  assert.equal(sanitizeReferrerHost("not-a-url"), "direct");
  assert.equal(sanitizeReferrerHost("https://insights.navigatorslab.com/trends"), "direct");
  assert.equal(sanitizeReferrerHost("http://localhost:3000/ideas"), "direct");
  assert.equal(sanitizeReferrerHost("https://www.google.com/search?q=navigators"), "google.com");
  assert.equal(sanitizeReferrerHost("https://news.ycombinator.com/item?id=1"), "news.ycombinator.com");
});

test("recordAnalyticsEvent and summarizeSiteAnalytics aggregate rooms, funnel, and prune >30d", async () => {
  setDocStore(memoryKvDocStore());
  const baseDay = Date.parse("2026-12-03T18:00:00Z");

  // Seed 33 distinct UTC days so pruning drops the oldest 3.
  for (let i = 32; i >= 1; i--) {
    const ts = baseDay - i * 86_400_000;
    await recordAnalyticsEvent(
      { type: "pageview", path: "/trends", newDailyVisitor: true, country: "US", device: "desktop" },
      ts,
    );
  }

  // Record today's traffic + funnel events.
  await recordAnalyticsEvent(
    {
      type: "pageview",
      path: "/trends",
      newDailyVisitor: true,
      country: "US",
      device: "desktop",
      referrer: "https://www.google.com/",
    },
    baseDay,
  );
  await recordAnalyticsEvent(
    {
      type: "pageview",
      path: "/ideas",
      newDailyVisitor: false,
      country: "IN",
      device: "mobile",
      referrer: "https://news.ycombinator.com/",
    },
    baseDay,
  );
  // Operator routes must be ignored.
  const ignored = await recordAnalyticsEvent({ type: "pageview", path: "/admin/manager" }, baseDay);
  assert.equal(ignored, false);

  await recordAnalyticsEvent({ type: "gate_voluntary" }, baseDay);
  await recordAnalyticsEvent({ type: "gate_required" }, baseDay);
  await recordAnalyticsEvent({ type: "gate_converted" }, baseDay);

  const summary = await summarizeSiteAnalytics(baseDay);
  assert.equal(summary.trackedDays, 30, "analytics store must prune beyond 30 days");
  assert.equal(summary.todayDate, "2026-12-03");
  assert.equal(summary.today.views, 2);
  assert.equal(summary.today.uniqueVisitors, 1);
  assert.equal(summary.today.deviceSplit.desktop, 1);
  assert.equal(summary.today.deviceSplit.mobile, 1);
  assert.equal(summary.today.gateFunnel.totalOpens, 2);
  assert.equal(summary.today.gateFunnel.converted, 1);
  assert.equal(summary.today.gateFunnel.conversionPct, 50);
  assert.equal(summary.last7d.views, 8); // 6 prior days + 2 today
  assert.equal(summary.last30d.views, 31); // 29 prior days + 2 today
});
