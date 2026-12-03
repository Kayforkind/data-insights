import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_STORED_POOLS,
  POOL_TTL_MS,
  freshPools,
  poolDepth,
  readImagePools,
  writeImagePools,
  type ImagePoolDoc,
} from "./storyImagePools";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";
import type { FoundImage } from "./storyImageResolve";

const img = (url: string): FoundImage => ({
  imageUrl: url,
  credit: "Wikipedia · Test",
  via: "wikipedia",
  via_title: "Test",
});

test("freshPools: expired pools and empty pools are not searchable", () => {
  const now = Date.now();
  const doc: ImagePoolDoc = {
    pools: {
      fresh: { at: now - 1_000, items: [img("https://a/1.jpg")] },
      expired: { at: now - POOL_TTL_MS - 1, items: [img("https://a/2.jpg")] },
      empty: { at: now, items: [] },
    },
  };
  const pools = freshPools(doc, now);
  assert.deepEqual([...pools.keys()], ["fresh"]);
  assert.equal(poolDepth(doc, now).candidates, 1);
});

test("writeImagePools: refreshes searched phrases, keeps the rest, drops the stale", async () => {
  setDocStore(memoryKvDocStore());
  try {
    const now = Date.now();
    const stored: ImagePoolDoc = {
      pools: {
        keep: { at: now - 1_000, items: [img("https://a/keep.jpg")] },
        refresh: { at: now - 1_000, items: [img("https://a/old.jpg")] },
        stale: { at: now - POOL_TTL_MS - 1, items: [img("https://a/dead.jpg")] },
      },
    };
    const pools = new Map<string, FoundImage[]>([
      ["refresh", [img("https://a/new.jpg")]],
      ["added", [img("https://a/added.jpg")]],
      ["throttled", []],
    ]);

    await writeImagePools(stored, pools, new Set(["refresh", "added", "throttled"]), now);

    const after = await readImagePools();
    assert.deepEqual(Object.keys(after.pools).sort(), ["added", "keep", "refresh"]);
    assert.equal(after.pools.refresh.items[0].imageUrl, "https://a/new.jpg");
    assert.equal(after.pools.refresh.at, now);
    // An empty result is not remembered — a throttled search must be retried.
    assert.equal(after.pools.throttled, undefined);
  } finally {
    setDocStore(fileDocStore());
  }
});

test("writeImagePools: the book stays small by keeping the newest pools", async () => {
  setDocStore(memoryKvDocStore());
  try {
    const now = Date.now();
    const total = MAX_STORED_POOLS + 25;
    const doc: ImagePoolDoc = { pools: {} };
    for (let i = 0; i < total; i++) {
      // Distinct ages, so "newest" is unambiguous.
      doc.pools[`phrase-${i}`] = { at: now - (total - i), items: [img(`https://a/${i}.jpg`)] };
    }
    await writeImagePools(doc, new Map(), new Set(), now);
    const after = await readImagePools();
    assert.equal(Object.keys(after.pools).length, MAX_STORED_POOLS);
    // The newest survive, the oldest are trimmed.
    assert.ok(after.pools[`phrase-${total - 1}`]);
    assert.equal(after.pools["phrase-24"], undefined);
  } finally {
    setDocStore(fileDocStore());
  }
});

test("readImagePools: a missing or malformed document degrades to an empty book", async () => {
  setDocStore(memoryKvDocStore({ "story-image-pools.json": "{not json" }));
  try {
    assert.deepEqual(await readImagePools(), { pools: {} });
  } finally {
    setDocStore(fileDocStore());
  }
});
