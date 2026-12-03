import { test } from "node:test";
import assert from "node:assert/strict";
import { verifyTurnstileToken } from "./turnstile";

function mockFetch(payload: unknown, status = 200): typeof fetch {
  return (async () =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    })) as unknown as typeof fetch;
}

test("verifyTurnstileToken accepts valid success, matching action, and approved hostname", async () => {
  const res = await verifyTurnstileToken({
    token: "valid-token",
    expectedAction: "launch_submit",
    remoteIp: "203.0.113.10",
    secret: "test-secret",
    allowedHostnames: ["insights.navigatorslab.com"],
    fetchImpl: mockFetch({
      success: true,
      action: "launch_submit",
      hostname: "insights.navigatorslab.com",
    }),
  });
  assert.deepEqual(res, { ok: true, hostname: "insights.navigatorslab.com" });
});

test("verifyTurnstileToken rejects missing/oversized tokens without calling upstream", async () => {
  const empty = await verifyTurnstileToken({
    token: "",
    expectedAction: "launch_submit",
    secret: "test-secret",
    allowedHostnames: ["insights.navigatorslab.com"],
  });
  assert.equal(empty.ok, false);

  const tooLong = await verifyTurnstileToken({
    token: "x".repeat(2049),
    expectedAction: "launch_submit",
    secret: "test-secret",
    allowedHostnames: ["insights.navigatorslab.com"],
  });
  assert.equal(tooLong.ok, false);
});

test("verifyTurnstileToken rejects wrong action, wrong hostname, or failed/replayed token", async () => {
  const wrongAction = await verifyTurnstileToken({
    token: "tok",
    expectedAction: "launch_vote",
    secret: "test-secret",
    allowedHostnames: ["insights.navigatorslab.com"],
    fetchImpl: mockFetch({
      success: true,
      action: "launch_submit",
      hostname: "insights.navigatorslab.com",
    }),
  });
  assert.deepEqual(wrongAction, { ok: false, reason: "action_mismatch" });

  const wrongHost = await verifyTurnstileToken({
    token: "tok",
    expectedAction: "launch_vote",
    secret: "test-secret",
    allowedHostnames: ["insights.navigatorslab.com"],
    fetchImpl: mockFetch({
      success: true,
      action: "launch_vote",
      hostname: "evil.example.com",
    }),
  });
  assert.deepEqual(wrongHost, { ok: false, reason: "hostname_mismatch" });

  const replayed = await verifyTurnstileToken({
    token: "tok",
    expectedAction: "launch_vote",
    secret: "test-secret",
    allowedHostnames: ["insights.navigatorslab.com"],
    fetchImpl: mockFetch({
      success: false,
      "error-codes": ["timeout-or-duplicate"],
    }),
  });
  assert.deepEqual(replayed, { ok: false, reason: "timeout-or-duplicate" });
});
