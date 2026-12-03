import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formatAdsTxt,
  normalizeAdSenseClientId,
  normalizeSlotId,
  readAdSenseConfig,
  writeAdSenseConfig,
} from "./adsense";
import { memoryKvDocStore, setDocStore } from "./storage";

test("normalizeAdSenseClientId validates and normalizes ca-pub / pub IDs", () => {
  assert.equal(normalizeAdSenseClientId("ca-pub-1234567890123456"), "ca-pub-1234567890123456");
  assert.equal(normalizeAdSenseClientId("pub-1234567890123456"), "ca-pub-1234567890123456");
  assert.equal(normalizeAdSenseClientId("  CA-PUB-9988776655443322  "), "ca-pub-9988776655443322");
  assert.equal(normalizeAdSenseClientId(""), "");
  assert.equal(normalizeAdSenseClientId("ca-pub-abc"), null);
  assert.equal(normalizeAdSenseClientId("random-string"), null);
});

test("formatAdsTxt emits Google DIRECT record when configured and helpful comment when empty", () => {
  assert.equal(
    formatAdsTxt({ clientId: "ca-pub-1234567890123456" }),
    "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n",
  );
  assert.match(formatAdsTxt({ clientId: "" }), /^# Navigators Insights ads\.txt/);
});

test("writeAdSenseConfig and readAdSenseConfig round-trip cleanly through KV", async () => {
  setDocStore(memoryKvDocStore());
  const saved = await writeAdSenseConfig({
    enabled: true,
    clientId: "pub-1234567890123456",
    autoAds: true,
    slots: {
      leaderboard: "1234567890",
      inFeed: "2345678901",
      articleFooter: "bad-slot",
    },
  });

  assert.equal(saved.enabled, true);
  assert.equal(saved.clientId, "ca-pub-1234567890123456");
  assert.equal(saved.slots.leaderboard, "1234567890");
  assert.equal(saved.slots.inFeed, "2345678901");
  assert.equal(saved.slots.articleFooter, "");
  assert.equal(normalizeSlotId("12345"), "12345");

  const readBack = await readAdSenseConfig();
  assert.equal(readBack.enabled, true);
  assert.equal(readBack.clientId, "ca-pub-1234567890123456");
  assert.equal(readBack.slots.leaderboard, "1234567890");
});
