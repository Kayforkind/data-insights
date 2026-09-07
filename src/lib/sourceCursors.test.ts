import { test } from "node:test";
import assert from "node:assert/strict";
import { conditionalRequestHeaders, cursorFromHttpHeaders } from "./sourceCursors";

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
