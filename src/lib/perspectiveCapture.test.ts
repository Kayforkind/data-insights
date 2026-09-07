import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignStance,
  filterComments,
  looksLikeBot,
  youtubeApiEnabled,
} from "./perspectiveCapture";

test("assignStance buckets by keyword family", () => {
  assert.equal(assignStance("Finally someone showed real numbers, great video"), "supportive");
  assert.equal(assignStance("Sounds like marketing hype to me, show me the benchmarks"), "skeptical");
  assert.equal(assignStance("This is garbage, it failed in two days, bakwas"), "critical");
  assert.equal(assignStance("What does this mean for Pakistan and India? hamare mulk mein"), "regional-lens");
  assert.equal(assignStance("Actually that's not right, the spec sheet says otherwise"), "correction");
  assert.equal(assignStance("lol 😂 the meme at the end killed me"), "humor");
  assert.equal(assignStance("The event is scheduled for March"), "off-topic");
});

test("looksLikeBot kills obvious junk", () => {
  assert.equal(looksLikeBot("hi"), true); // too short
  assert.equal(looksLikeBot("check https://spam.example.com"), true); // bare link
  assert.equal(looksLikeBot("subscribe to my channel for giveaways"), true);
  assert.equal(looksLikeBot("FREE CRYPTO airdrop click now"), true);
  assert.equal(looksLikeBot("aaaaaaaaaaaa"), true);
  assert.equal(looksLikeBot("same word same word same word same word same word same word"), true);
  assert.equal(looksLikeBot("Honestly the thermal numbers surprised me this generation."), false);
});

test("filterComments dedupes, caps per video, prefers most-liked", () => {
  const raw = [
    { id: "a", author: "x", text: "Great analysis, very useful.", likes: 5, publishedAt: 1, url: "u", videoId: "v1" },
    { id: "b", author: "y", text: "Great analysis, very useful.", likes: 9, publishedAt: 2, url: "u", videoId: "v1" }, // dup
    { id: "c", author: "z", text: "subscribe to my channel", likes: 100, publishedAt: 3, url: "u", videoId: "v1" }, // bot, high likes
    { id: "d", author: "w", text: "Skeptical about the pricing claims here.", likes: 7, publishedAt: 4, url: "u", videoId: "v2" },
  ];
  const kept = filterComments(raw);
  assert.deepEqual(kept.map((c) => c.id), ["b", "d"]);
});

test("filterComments enforces per-video cap", () => {
  const raw = Array.from({ length: 8 }, (_, i) => ({
    id: `c${i}`,
    author: "x",
    text: `Unique comment number ${i} with plenty of words`,
    likes: 10 - i,
    publishedAt: i,
    url: "u",
    videoId: "v1",
  }));
  const kept = filterComments(raw, 3);
  assert.equal(kept.length, 3);
});

test("youtubeApiEnabled reflects env only", () => {
  const prev = process.env.YOUTUBE_API_KEY;
  try {
    delete process.env.YOUTUBE_API_KEY;
    assert.equal(youtubeApiEnabled(), false);
    process.env.YOUTUBE_API_KEY = "test-key";
    assert.equal(youtubeApiEnabled(), true);
  } finally {
    if (prev === undefined) delete process.env.YOUTUBE_API_KEY;
    else process.env.YOUTUBE_API_KEY = prev;
  }
});
