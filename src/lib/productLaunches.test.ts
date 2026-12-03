import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addLaunchComment,
  deleteLaunchItemAdmin,
  getPublicLaunchById,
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

test("community HN feed supports link & ask posts, comments, admin delete, and blocks adult/porn content", async () => {
  setDocStore(memoryKvDocStore());
  try {
    // 1. Porn/adult post blocked with 400
    const blockedPost = await submitProductLaunch(
      {
        postType: "link",
        productName: "Best free porn videos 2026",
        productUrl: "https://pornhub.com/trending",
        category: "Design & Media",
        founderName: "Spammer",
        founderEmail: "spam@gmail.com",
      },
      "203.0.113.50",
    );
    assert.equal(blockedPost.ok, false);
    if (!blockedPost.ok) assert.equal(blockedPost.status, 400);

    // 2. Ask NI text-only discussion without URL passes with regular email (no @gmail badge)
    const ask = await submitProductLaunch(
      {
        postType: "ask",
        productName: "Ask NI: How are you evaluating SQLite vs Postgres on edge Workers?",
        description:
          "We are deciding between D1, Turso, and Neon for multi-tenant read-heavy SaaS apps under 20ms latency.",
        productUrl: "",
        category: "Data & Infra",
        founderName: "Samira Patel",
        founderEmail: "samira@gmail.com",
      },
      "203.0.113.51",
    );
    assert.equal(ask.ok, true);
    if (!ask.ok) return;
    assert.equal(ask.launch.postType, "ask");
    assert.equal(ask.launch.verifiedDomain, false);
    assert.equal(ask.launch.companyDomain, "");

    // 3. Link post passes
    const link = await submitProductLaunch(
      {
        postType: "link",
        productName: "Benchmarking ML-KEM-768 handshake overhead in Cloudflare Pingora",
        productUrl: "https://engineering.example.org/pqc-pingora",
        category: "Security & Privacy",
        founderName: "Samira Patel",
        founderEmail: "samira@gmail.com",
      },
      "203.0.113.51",
    );
    assert.equal(link.ok, true);

    // 4. Adult/NSFW comment rejected with 400
    const badComment = await addLaunchComment(ask.launch.id, {
      author: "Bot",
      text: "Check out my onlyfans nudes at https://onlyfans.com/spam",
    });
    assert.equal(badComment.ok, false);
    if (!badComment.ok) assert.equal(badComment.status, 400);

    // 5. Legitimate technical comment succeeds and increments commentCount
    const goodComment = await addLaunchComment(ask.launch.id, {
      author: "Devon Wu",
      text: "We moved read-heavy indexes to D1 with KV snapshots and cut p95 from 84ms to 19ms.",
    });
    assert.equal(goodComment.ok, true);
    if (!goodComment.ok) return;
    assert.equal(goodComment.commentCount, 1);

    const thread = await getPublicLaunchById(ask.launch.id);
    assert.ok(thread);
    assert.equal(thread.comments.length, 1);

    // 6. Admin delete removes comment cleanly
    const deletedComment = await deleteLaunchItemAdmin(ask.launch.id, goodComment.comment.id);
    assert.equal(deletedComment, true);
    const afterDel = await getPublicLaunchById(ask.launch.id);
    assert.equal(afterDel?.comments.length, 0);
  } finally {
    setDocStore(fileDocStore());
  }
});
