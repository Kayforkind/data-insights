import { test } from "node:test";
import assert from "node:assert/strict";
import { isSafeRemoteImageUrl, normalizeImageUrl } from "./imageUrl";

test("normalizeImageUrl decodes HTML entities in query strings", () => {
  const url = normalizeImageUrl(
    "https://images.unsplash.com/photo-1?crop&#x3D;entropy&cs&#x3D;tinysrgb",
  );
  assert.ok(url);
  assert.ok(url.includes("crop=entropy"));
  assert.ok(!url.includes("&#x3D;"));
});

test("normalizeImageUrl strips Twitter size suffixes", () => {
  assert.equal(
    normalizeImageUrl("https://pbs.twimg.com/media/abc.jpg:large"),
    "https://pbs.twimg.com/media/abc.jpg",
  );
});

test("isSafeRemoteImageUrl rejects loopback and private hosts", () => {
  assert.equal(isSafeRemoteImageUrl("https://example.com/a.jpg"), true);
  assert.equal(isSafeRemoteImageUrl("http://localhost/secret"), false);
  assert.equal(isSafeRemoteImageUrl("http://127.0.0.1/x"), false);
  assert.equal(isSafeRemoteImageUrl("http://192.168.1.9/x"), false);
  assert.equal(isSafeRemoteImageUrl("file:///etc/passwd"), false);
});
