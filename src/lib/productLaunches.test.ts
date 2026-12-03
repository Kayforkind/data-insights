import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isBusinessEmail,
  listPublicLaunches,
  normalizeProductUrl,
  submitProductLaunch,
  voteProductLaunch,
} from "./productLaunches";
import { fileDocStore, memoryKvDocStore, setDocStore } from "./storage";

test("isBusinessEmail rejects personal webmail & disposable domains, accepts custom business domains", () => {
  for (const bad of [
    "founder@gmail.com",
    "founder@outlook.com",
    "founder@yahoo.com",
    "founder@icloud.com",
    "founder@proton.me",
    "founder@mailinator.com",
    "not-an-email",
  ]) {
    assert.equal(isBusinessEmail(bad).ok, false, bad);
  }
  const ok = isBusinessEmail("  Founder@AcmeAI.io ");
  assert.deepEqual(ok, { ok: true, email: "founder@acmeai.io", domain: "acmeai.io" });
});

test("normalizeProductUrl requires public https URLs and rejects localhost/private IPs", () => {
  assert.equal(normalizeProductUrl("https://acme.ai/launch"), "https://acme.ai/launch");
  assert.equal(normalizeProductUrl("acme.ai"), "https://acme.ai/");
  assert.equal(normalizeProductUrl("http://acme.ai"), null);
  assert.equal(normalizeProductUrl("https://localhost:3000"), null);
  assert.equal(normalizeProductUrl("https://192.168.1.5"), null);
  assert.equal(normalizeProductUrl("javascript:alert(1)"), null);
});

test("submitProductLaunch enforces 1 product per business email and strips private email publicly", async () => {
  setDocStore(memoryKvDocStore());
  try {
    const first = await submitProductLaunch(
      {
        productName: "TracePilot",
        tagline: "Zero-overhead runtime tracing for Cloudflare Workers teams",
        description:
          "Captures real subrequest latency, KV hot keys, and cold starts across production Workers without external collectors.",
        productUrl: "https://tracepilot.dev",
        category: "Developer Tools",
        founderName: "Maya Chen",
        founderEmail: "maya@tracepilot.dev",
      },
      "203.0.113.42",
    );
    assert.equal(first.ok, true);
    if (!first.ok) return;
    assert.equal(first.launch.companyDomain, "tracepilot.dev");
    assert.equal(first.launch.votes, 1);
    assert.equal(first.launch.votedByMe, true);
    assert.equal("founderEmail" in first.launch, false);
    assert.equal("voterIpHashes" in first.launch, false);

    // Second submission from the exact same business email must be rejected (409).
    const dup = await submitProductLaunch(
      {
        productName: "TracePilot 2",
        tagline: "Another product from the same business email address",
        description:
          "Attempting to post a second listing under the same founder business email must fail with 409.",
        productUrl: "https://tracepilot.dev/v2",
        category: "Developer Tools",
        founderName: "Maya Chen",
        founderEmail: "MAYA@tracepilot.dev",
      },
      "203.0.113.43",
    );
    assert.equal(dup.ok, false);
    if (!dup.ok) assert.equal(dup.status, 409);
  } finally {
    setDocStore(fileDocStore());
  }
});

test("voteProductLaunch enforces strictly 1 vote per IP per product", async () => {
  setDocStore(memoryKvDocStore());
  try {
    const initial = await listPublicLaunches("198.51.100.7");
    const pdfStudio = initial.find((l) => l.id === "pdf-studio");
    assert.ok(pdfStudio);
    assert.equal(pdfStudio.votes, 1);
    assert.equal(pdfStudio.votedByMe, false);

    const vote1 = await voteProductLaunch("pdf-studio", "198.51.100.7");
    assert.deepEqual(vote1, { ok: true, alreadyVoted: false, votes: 2 });

    // Same IP voting again is rejected with 409 alreadyVoted.
    const voteDup = await voteProductLaunch("pdf-studio", "198.51.100.7");
    assert.equal(voteDup.ok, false);
    assert.equal(voteDup.alreadyVoted, true);
    if (!voteDup.ok) assert.equal(voteDup.votes, 2);

    // Different IP succeeds.
    const voteOther = await voteProductLaunch("pdf-studio", "198.51.100.8");
    assert.deepEqual(voteOther, { ok: true, alreadyVoted: false, votes: 3 });

    const after = await listPublicLaunches("198.51.100.7");
    assert.equal(after.find((l) => l.id === "pdf-studio")?.votedByMe, true);
  } finally {
    setDocStore(fileDocStore());
  }
});
