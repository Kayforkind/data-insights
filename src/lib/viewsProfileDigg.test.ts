import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryKvDocStore, setDocStore, writeDoc } from "./storage";
import {
  classifySsrViewer,
  flushStoryViews,
  isNonHumanUserAgent,
  isPrefetchHeader,
  readStoryViewsFor,
  readStoryViewTotals,
  recordStoryView,
  resetStoryViewsBufferForTests,
} from "./storyViews";
import { readLikes } from "./likes";
import {
  getProfileByToken,
  getPublicProfileByHandle,
  recordProfileShare,
  toClientProfile,
  toggleProfileBookmark,
  upsertReaderProfile,
} from "./readerProfiles";
import { parseDiggHtml } from "./ingest";

function makeHeaders(entries: Record<string, string>): Headers {
  const h = new Headers();
  for (const [k, v] of Object.entries(entries)) {
    h.set(k, v);
  }
  return h;
}

test("classifySsrViewer separates human browsers, non-human bots/AI crawlers, and prefetches", () => {
  const chromeUa =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  assert.equal(isNonHumanUserAgent(chromeUa), false);
  assert.equal(classifySsrViewer(makeHeaders({ "user-agent": chromeUa })), "human");

  for (const botUa of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
    "ClaudeBot/1.0 (+claudebot@anthropic.com)",
    "PerplexityBot/1.0",
    "curl/8.5.0",
    "python-requests/2.32.3",
    "",
  ]) {
    assert.equal(isNonHumanUserAgent(botUa), true, `Expected bot UA: ${botUa}`);
    assert.equal(classifySsrViewer(makeHeaders({ "user-agent": botUa })), "nonHuman");
  }

  // Prefetch & RSC navigations must never inflate view counters.
  assert.equal(
    isPrefetchHeader(makeHeaders({ "user-agent": chromeUa, "next-router-prefetch": "1" })),
    true,
  );
  assert.equal(
    classifySsrViewer(makeHeaders({ "user-agent": "Googlebot/2.1", purpose: "prefetch" })),
    null,
  );
  assert.equal(classifySsrViewer(makeHeaders({ "user-agent": chromeUa, rsc: "1" })), null);
});

test("storyViews tracks human + nonHuman views, seeds legacy likes, and flushes KV deltas cleanly", async () => {
  setDocStore(memoryKvDocStore());
  resetStoryViewsBufferForTests();

  // Seed legacy like count so historical engagement is preserved.
  await writeDoc("reactions.json", {
    "story-legacy-1": { like: 5, insight: 2, spark: 1 },
  });

  const before = await readStoryViewsFor("story-legacy-1");
  assert.deepEqual({ total: before.total, human: before.human, nonHuman: before.nonHuman }, {
    total: 5,
    human: 5,
    nonHuman: 0,
  });

  const t0 = 1_765_000_000_000;
  const afterHuman = await recordStoryView("story-legacy-1", "human", t0);
  assert.equal(afterHuman.human, 6);
  assert.equal(afterHuman.nonHuman, 0);
  assert.equal(afterHuman.total, 6);

  // Within the 60s KV coalesce window, non-human hits buffer in isolate memory
  // and still reflect immediately on reads, then persist cleanly on flush.
  const afterBot = await recordStoryView("story-legacy-1", "nonHuman", t0 + 1_000);
  assert.equal(afterBot.human, 6);
  assert.equal(afterBot.nonHuman, 1);
  assert.equal(afterBot.total, 7);

  await recordStoryView("story-fresh-2", "nonHuman", t0 + 2_000);
  const flushed = await flushStoryViews(t0 + 3_000);
  assert.equal(flushed, 2);

  // Clearing isolate buffer verifies everything was durably flushed to store.
  resetStoryViewsBufferForTests();
  const totals = await readStoryViewTotals();
  assert.equal(totals["story-legacy-1"], 7);
  assert.equal(totals["story-fresh-2"], 1);

  const likesFacade = await readLikes();
  assert.equal(likesFacade["story-legacy-1"], 7);
  assert.equal(likesFacade["story-fresh-2"], 1);
});

test("readerProfiles supports cloud bookmarks, personal notes, cross-device email sync, and public handle views", async () => {
  setDocStore(memoryKvDocStore());

  // 1. First-click bookmarking auto-provisions a guest profile.
  const firstTap = await toggleProfileBookmark({
    storyId: "story-ai-101",
    saved: true,
    note: "Great inference benchmark",
    now: 1000,
  });
  assert.equal(firstTap.saved, true);
  assert.equal(firstTap.bookmarks.length, 1);
  assert.equal(firstTap.bookmarks[0]?.note, "Great inference benchmark");

  // 2. Upgrading profile sets display name, email, bio, tags, and handle.
  const created = await upsertReaderProfile({
    token: firstTap.profile.token,
    name: "Alex Rivera",
    email: "alex@navigatorslab.com",
    bio: "Tracking AI infra and security",
    location: "Austin, TX",
    tags: ["AI infrastructure", "Security"],
    publicProfile: true,
    mergeBookmarks: ["story-sec-202"],
    now: 2000,
  });
  assert.equal(created.profile.handle, "alex-rivera");
  assert.equal(created.profile.bookmarks.length, 2);
  assert.deepEqual(
    created.profile.bookmarks.map((b) => b.storyId),
    ["story-sec-202", "story-ai-101"],
  );

  // Secret token must never leak to client payloads.
  const safe = toClientProfile(created.profile);
  assert.equal("token" in safe, false);

  // 3. Cross-device sign-in with the same email re-links and merges device guest bookmarks.
  const relinked = await upsertReaderProfile({
    email: "ALEX@navigatorslab.com",
    mergeBookmarks: ["story-digg-303"],
    now: 3000,
  });
  assert.equal(relinked.created, false);
  assert.equal(relinked.profile.token, created.profile.token);
  assert.equal(relinked.profile.bookmarks.length, 3);

  // 4. Share counter + public profile view + bookmark removal.
  const sharedCount = await recordProfileShare(created.profile.token, 4000);
  assert.equal(sharedCount, 1);

  const pub = await getPublicProfileByHandle("alex-rivera");
  assert.ok(pub);
  assert.equal(pub.name, "Alex Rivera");
  assert.equal(pub.sharedCount, 1);
  assert.equal(pub.bookmarks.length, 3);

  const removed = await toggleProfileBookmark({
    token: created.profile.token,
    storyId: "story-sec-202",
    saved: false,
    now: 5000,
  });
  assert.equal(removed.saved, false);
  assert.equal(removed.bookmarks.length, 2);

  // Turning publicProfile off hides it from /readers/[slug].
  await upsertReaderProfile({
    token: created.profile.token,
    publicProfile: false,
    now: 6000,
  });
  assert.equal(await getPublicProfileByHandle("alex-rivera"), null);
  assert.ok(await getProfileByToken(created.profile.token));
});

test("parseDiggHtml parses curated Digg SSR clusters cleanly in linear time without backtracking", () => {
  const sampleHtml = `
    <div data-slot="item-content">
      <div data-slot="item-title" class="line-clamp-1">
        <a data-post-link-role="headline" href="/ai/35gzl2ar">
          <h3 data-post-headline="true">Qwen4 gets day-one local support &amp; quantized weights</h3>
        </a>
      </div>
      <p data-slot="item-description" data-post-description="true">Hugging Face announces local tools and quantized versions for Alibaba&#39;s model; Llama&#39;s Q8_0 listing calls for 64GB-plus memory across workstations.</p>
      <div data-slot="button-group-text">
        <span aria-live="polite" aria-atomic="true"><span class="sr-only">155</span></span>
      </div>
      <div data-slot="post-source-meta-content">
        <a href="/ai/35gzl2ar#source-posts">18 Sources</a>
        <span data-slot="post-source-meta-time-compact">, <!-- -->2h ago</span>
      </div>
    </div>
    <div data-slot="item-content">
      <div data-slot="item-title">
        <a href="/tech/99abc123">
          <h3 data-post-headline="true">Cloudflare ships zero-egress edge database upgrade</h3>
        </a>
      </div>
      <p data-post-description="true">Multiple cloud infrastructure benchmarks show 40% latency drop.</p>
      <span aria-live="polite"><span class="sr-only">1,240</span></span>
      <a href="/tech/99abc123#source-posts">42 Sources</a>
      <span data-slot="post-source-meta-time-compact">, 35m ago</span>
    </div>
  `;

  const now = 1_765_000_000_000;
  const events = parseDiggHtml(sampleHtml, "AI", ["ai"], now);
  assert.equal(events.length, 2);

  const first = events[0]!;
  assert.equal(first.source, "digg");
  assert.equal(first.url, "https://digg.com/ai/35gzl2ar");
  assert.equal(first.title, "Qwen4 gets day-one local support & quantized weights");
  assert.ok(first.excerpt && first.excerpt.length <= 280);
  assert.equal(first.contentBasis, "rss-excerpt");
  assert.equal(first.imageUrl, undefined);
  assert.equal(first.score, 155 + 18 * 2);
  assert.equal(first.publishedAt, now - 2 * 3_600_000);
  assert.deepEqual(first.tags, ["desk:AI", "digg", "ai"]);
  assert.equal(first.socialPulse?.platform, "digg");
  assert.equal(first.socialPulse?.score, 155);
  assert.match(first.socialPulse?.reactions[0]?.text ?? "", /18 publisher sources/);

  const second = events[1]!;
  assert.equal(second.url, "https://digg.com/tech/99abc123");
  assert.equal(second.score, 1240 + 42 * 2);
  assert.equal(second.publishedAt, now - 35 * 60_000);
});
