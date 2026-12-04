import { test } from "node:test";
import assert from "node:assert/strict";
import { extractJsonPayload } from "./opencli";
import {
  deskHintFromTags,
  mapRedditWinner,
  mapYoutubeWinner,
  parseEngagement,
  parseEpoch,
  pulseFromAlgoliaHnItem,
  redditPostId,
  youtubeVideoId,
} from "./socialTrends";

test("extractJsonPayload skips daemon chatter before the array", () => {
  const payload = extractJsonPayload('Daemon: not running\n[{"title":"x"}]');
  assert.deepEqual(payload, [{ title: "x" }]);
});

test("parseEngagement reads k/m suffixes and view labels", () => {
  assert.equal(parseEngagement(16856), 16856);
  assert.equal(parseEngagement("16.8k"), 16800);
  assert.equal(parseEngagement("1.2M views"), 1_200_000);
  assert.equal(parseEngagement("not a number"), undefined);
});

test("youtubeVideoId accepts watch, short, and youtu.be URLs", () => {
  assert.equal(youtubeVideoId("https://www.youtube.com/watch?v=abcdefghijk"), "abcdefghijk");
  assert.equal(youtubeVideoId("https://youtu.be/abcdefghijk"), "abcdefghijk");
  assert.equal(youtubeVideoId("https://www.youtube.com/shorts/abcdefghijk"), "abcdefghijk");
});

test("redditPostId reads the comments path", () => {
  assert.equal(
    redditPostId("https://www.reddit.com/r/programming/comments/1w190pa/hello/"),
    "1w190pa",
  );
});

test("mapRedditWinner drops meme subs and keeps desk subs", () => {
  const drop = mapRedditWinner({
    title: "tea stain",
    url: "https://www.reddit.com/r/mildlyinfuriating/comments/abc/tea/",
    subreddit: "r/mildlyinfuriating",
    score: 9000,
  });
  assert.equal(drop, null);
  const keep = mapRedditWinner({
    title: "New systems language ships",
    url: "https://www.reddit.com/r/programming/comments/abc/lang/",
    subreddit: "r/programming",
    score: 4200,
    created_utc: 1_700_000_000,
  });
  assert.ok(keep);
  assert.equal(keep.source, "reddit");
  assert.ok(keep.tags?.includes("desk:Software & Dev"));
  assert.equal(deskHintFromTags(keep.tags), "Software & Dev");
  assert.equal(keep.socialPulse?.platform, "reddit");
  assert.equal(keep.socialPulse?.score, 4200);
});

test("mapYoutubeWinner files the search onto the given desk", () => {
  const event = mapYoutubeWinner(
    {
      title: "GPT-5 demo",
      url: "https://www.youtube.com/watch?v=abcdefghijk",
      channel: "Two Minute Papers",
      views: "2.1M views",
    },
    "AI",
  );
  assert.ok(event);
  assert.equal(event.source, "youtube");
  assert.equal(event.score, 2_100_000);
  assert.ok(event.tags?.includes("desk:AI"));
  assert.ok(event.imageUrl?.includes("abcdefghijk"));
  assert.equal(event.socialPulse?.platform, "youtube");
});

test("parseEpoch treats unix seconds as milliseconds", () => {
  assert.equal(parseEpoch(1_700_000_000), 1_700_000_000_000);
  assert.ok(parseEpoch("3 days ago") < Date.now());
});

test("pulseFromAlgoliaHnItem strips HTML, drops deleted/short comments, and caps to 5 reactions", () => {
  const pulse = pulseFromAlgoliaHnItem({
    points: 412,
    children: [
      { author: "alice", text: "<p>We hit this exact OAuth token rotation failure in prod &amp; built a wrapper.</p>", points: 55 },
      { author: "bob", text: "[deleted]" },
      { author: "tiny", text: "nice!" },
      { author: "carol", text: "<p>Biggest missing piece for small security teams is automated CVE remediation tracking.</p>" },
    ],
  });
  assert.ok(pulse);
  assert.equal(pulse.platform, "hackernews");
  assert.equal(pulse.score, 412);
  assert.equal(pulse.reactions.length, 2);
  assert.equal(pulse.reactions[0]?.author, "alice");
  assert.ok(pulse.reactions[0]?.text.includes("prod & built a wrapper"));
  assert.ok(!pulse.reactions[0]?.text.includes("<p>"));
});
