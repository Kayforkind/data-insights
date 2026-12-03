import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addSubscriber,
  ICP_TAGS,
  normalizeEmail,
  normalizeLocation,
  normalizeName,
  normalizeTags,
  readSubscribers,
  subscribersToCsv,
} from "./subscribers";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";

test("normalizeEmail accepts real addresses and trims them", () => {
  assert.equal(normalizeEmail("  Reader@Example.COM "), "reader@example.com");
  assert.equal(normalizeEmail("first.last+tag@sub.example.co.uk"), "first.last+tag@sub.example.co.uk");
  assert.equal(normalizeEmail("a_b-c@example.io"), "a_b-c@example.io");
});

test("normalizeEmail rejects what it cannot deliver to", () => {
  for (const bad of [
    "",
    "   ",
    "no-at-sign",
    "two@@example.com",
    "@example.com",
    "trailing@",
    "spaced out@example.com",
    "reader@localhost",
    "reader@example",
    "reader@example..com",
    "reader@example.com.",
    "someone@example.test",
    "someone@host.invalid",
    `${"a".repeat(65)}@example.com`,
    `${"a".repeat(250)}@example.com`,
  ]) {
    assert.equal(normalizeEmail(bad), null, JSON.stringify(bad));
  }
});

test("normalizeTags keeps known desks only, in canonical order", () => {
  assert.deepEqual(normalizeTags(["security", "AI Infrastructure"]), [
    "AI infrastructure",
    "Security",
  ]);
  assert.deepEqual(normalizeTags(["security", "security", "nonsense"]), ["Security"]);
  assert.deepEqual(normalizeTags("Security"), []);
  assert.deepEqual(normalizeTags(undefined), []);
  assert.equal(ICP_TAGS.length, 8);
});

test("normalizeName and normalizeLocation sanitize whitespace, control chars, and length", () => {
  assert.equal(normalizeName("  Ada   Lovelace <script> "), "Ada Lovelace script");
  assert.equal(normalizeName("A"), undefined);
  assert.equal(normalizeName(null), undefined);
  assert.equal(normalizeLocation("  Austin,  TX,  US "), "Austin, TX, US");
  assert.equal(normalizeLocation(" "), undefined);
});

test("addSubscriber persists profile fields and merges updates idempotently", async () => {
  setDocStore(memoryKvDocStore());
  try {
    const first = await addSubscriber("Reader@Example.com", ["Security"], "gate", {
      name: "Ada Lovelace",
      location: "London, UK",
      detectedGeo: "London, GB",
      marketingConsent: true,
    });
    assert.equal(first.created, true);
    assert.equal(first.subscriber.name, "Ada Lovelace");
    assert.equal(first.subscriber.location, "London, UK");
    assert.equal(first.subscriber.detectedGeo, "London, GB");
    assert.equal(first.subscriber.marketingConsent, true);

    const second = await addSubscriber("reader@example.com", ["AI infrastructure"], "footer", {
      location: "Austin, US",
      marketingConsent: false,
    });
    assert.equal(second.created, false);
    assert.equal(second.total, 1);
    assert.equal(second.subscriber.name, "Ada Lovelace");
    assert.equal(second.subscriber.location, "Austin, US");
    assert.equal(second.subscriber.marketingConsent, false);
    assert.deepEqual(second.subscriber.tags, ["Security", "AI infrastructure"]);
    assert.equal((await readSubscribers()).length, 1);
  } finally {
    setDocStore(fileDocStore());
  }
});

test("subscribersToCsv produces RFC-4180 CSV and neutralizes spreadsheet formula injection", () => {
  const csv = subscribersToCsv([
    {
      email: "ada@example.com",
      name: '=HYPERLINK("http://evil")',
      location: 'Austin, "TX"',
      detectedGeo: "Austin, TX, US",
      marketingConsent: true,
      tags: ["AI infrastructure", "Security"],
      source: "gate",
      addedAt: Date.UTC(2026, 11, 3, 4, 0, 0),
    },
  ]);
  const lines = csv.trim().split("\r\n");
  assert.equal(
    lines[0],
    "email,name,location,detected_geo,marketing_consent,tags,source,added_at_iso",
  );
  assert.ok(lines[1].includes(`"'=HYPERLINK(""http://evil"")"`), lines[1]);
  assert.ok(lines[1].includes(`"Austin, ""TX"""`), lines[1]);
  assert.ok(lines[1].includes("2026-12-03T04:00:00.000Z"), lines[1]);
});
