import { test } from "node:test";
import assert from "node:assert/strict";
import { sourceOutcome } from "./ingest";

test("sourceOutcome: HTTP success with items is used", () => {
  assert.equal(
    sourceOutcome({ ok: true, events: [{ title: "x" } as never] }),
    "used",
  );
});

test("sourceOutcome: 304 / unchanged is not a failure", () => {
  assert.equal(
    sourceOutcome({ ok: true, events: [], notModified: true }),
    "not-modified",
  );
});

test("sourceOutcome: empty 200 is still a failure", () => {
  assert.equal(sourceOutcome({ ok: true, events: [] }), "failed");
});

test("sourceOutcome: transport error is a failure", () => {
  assert.equal(sourceOutcome({ ok: false, error: "503" }), "failed");
});
