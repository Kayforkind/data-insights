import { after, test } from "node:test";
import assert from "node:assert/strict";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";
import {
  conditionalRequestHeaders,
  cursorFromHttpHeaders,
  getSourceCursor,
  resetCursorCache,
  setSourceCursorsBatch,
} from "./sourceCursors";

after(() => {
  resetCursorCache();
  setDocStore(fileDocStore());
});

test("conditionalRequestHeaders omits empty validators", () => {
  assert.deepEqual(conditionalRequestHeaders(undefined), {});
  assert.deepEqual(conditionalRequestHeaders({}), {});
});

test("conditionalRequestHeaders sends If-None-Match and If-Modified-Since", () => {
  assert.deepEqual(
    conditionalRequestHeaders({
      etag: '"abc"',
      lastModified: "Wed, 21 Oct 2015 07:28:00 GMT",
    }),
    {
      "If-None-Match": '"abc"',
      "If-Modified-Since": "Wed, 21 Oct 2015 07:28:00 GMT",
    },
  );
});

test("cursorFromHttpHeaders reads etag and last-modified", () => {
  const headers = new Map([
    ["etag", '"xyz"'],
    ["last-modified", "Thu, 01 Jan 2026 00:00:00 GMT"],
  ]);
  assert.deepEqual(
    cursorFromHttpHeaders((name) => headers.get(name) ?? null),
    { etag: '"xyz"', lastModified: "Thu, 01 Jan 2026 00:00:00 GMT" },
  );
});

test("cursorFromHttpHeaders returns null when the server sent no validators", () => {
  assert.equal(cursorFromHttpHeaders(() => null), null);
});

test("setSourceCursorsBatch writes multiple URL validators in one single store write", async () => {
  let writeCount = 0;
  const mem = memoryKvDocStore();
  const countingStore = {
    ...mem,
    async write(name: string, body: string) {
      writeCount += 1;
      await mem.write(name, body);
    },
  };
  resetCursorCache();
  setDocStore(countingStore);

  await setSourceCursorsBatch({
    "https://openai.com/news/rss.xml": { etag: '"oa-1"' },
    "https://blog.cloudflare.com/rss/": { lastModified: "Thu, 03 Dec 2026 00:00:00 GMT" },
    "https://empty.example/": {},
  });

  assert.equal(writeCount, 1, "batch flush must issue exactly one KV write");
  assert.equal((await getSourceCursor("https://openai.com/news/rss.xml"))?.etag, '"oa-1"');
  assert.equal(
    (await getSourceCursor("https://blog.cloudflare.com/rss/"))?.lastModified,
    "Thu, 03 Dec 2026 00:00:00 GMT",
  );
  assert.equal(await getSourceCursor("https://empty.example/"), undefined);
});
