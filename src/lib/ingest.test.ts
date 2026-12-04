import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCisaKevBody, sourceOutcome } from "./ingest";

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

test("parseCisaKevBody sorts newest dateAdded first and emits NVD URLs", () => {
  const sample = JSON.stringify({
    vulnerabilities: [
      {
        cveID: "CVE-2026-1001",
        vendorProject: "Acme",
        product: "EdgeProxy",
        vulnerabilityName: "Older RCE",
        dateAdded: "2026-11-10",
        shortDescription: "Remote code execution via malformed header parsing in EdgeProxy.",
        dueDate: "2026-12-01",
      },
      {
        cveID: "CVE-2026-9999",
        vendorProject: "VendorX",
        product: "AuthGate",
        vulnerabilityName: "Auth Bypass",
        dateAdded: "2026-12-03",
        shortDescription: "Authentication bypass allows unauthenticated admin session creation.",
        dueDate: "2026-12-24",
      },
    ],
  });
  const events = parseCisaKevBody(sample, 10);
  assert.equal(events.length, 2);
  assert.equal(events[0]?.source, "cisa-kev");
  assert.ok(events[0]?.title.startsWith("CVE-2026-9999: VendorX AuthGate"));
  assert.equal(events[0]?.url, "https://nvd.nist.gov/vuln/detail/CVE-2026-9999");
  assert.equal(events[0]?.contentBasis, "api-metadata");
  assert.ok(events[0]?.excerpt?.includes("2026-12-24"));
});
