import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchThreadComments, tokensOf } from "./perspectiveReddit";

test("tokensOf prefers entities and long title tokens", () => {
  const tokens = tokensOf({
    title: "Nvidia unveils the RTX 5090 with local AI features",
    enrichment: { entities: ["Nvidia", "RTX"] },
  });
  assert.ok(tokens.includes("nvidia"));
  assert.ok(tokens.includes("rtx"));
  assert.ok(!tokens.includes("the"));
  assert.ok(tokens.length <= 6);
});

test("fetchThreadComments parses a keyless reddit JSON payload", async () => {
  // Stub global fetch to return a realistic thread payload.
  const payload = [
    { kind: "Listing" },
    {
      data: {
        children: [
          { data: { id: "c1", author: "dev", body: "Finally solid benchmarks, this changes the math for small teams.", score: 120, created_utc: 1_700_000_000 } },
          { data: { id: "c2", author: "skeptic", body: "Sounds like marketing hype until independent tests confirm.", score: 90, created_utc: 1_700_000_100 } },
          { data: { id: "c3", author: "gone", body: "[deleted]", score: 5, created_utc: 1_700_000_200 } },
        ],
      },
    },
  ];
  const original = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(payload), { status: 200 })) as typeof fetch;
  try {
    const { comments, fetched } = await fetchThreadComments("https://www.reddit.com/r/technology/comments/abc/test/");
    assert.equal(fetched, 2);
    assert.equal(comments[0].id, "rd-c1");
    assert.equal(comments[0].videoId, "reddit-thread");
    assert.equal(comments[1].stanceOf, "skeptical");
    assert.equal(comments.some((c) => c.id === "rd-c3"), false); // deleted skipped
  } finally {
    globalThis.fetch = original;
  }
});
