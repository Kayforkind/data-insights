import { test } from "node:test";
import assert from "node:assert/strict";
import { moderateText, isSafeReply } from "./moderation";

test("clean comments are approved", () => {
  assert.equal(moderateText("Great writeup — the timeline matters a lot here.").status, "approved");
  assert.equal(moderateText("I disagree with the framing, but fair points.").status, "approved");
});

test("prohibited language is removed", () => {
  const result = moderateText("This is a load of faggot nonsense and you should kys");
  assert.equal(result.status, "removed");
  assert.ok(result.reason);
});

test("too-short and too-long comments are removed", () => {
  assert.equal(moderateText("a").status, "removed");
  assert.equal(moderateText("x".repeat(700)).status, "removed");
});

test("link spam and contact harvesting go to pending", () => {
  assert.equal(
    moderateText("Check this https://spam.example and https://more.example and https://third.example").status,
    "pending",
  );
  assert.equal(moderateText("Email me at buyer@example.com for details").status, "pending");
});

test("shouting and gibberish go to pending", () => {
  assert.equal(moderateText("THIS STORY IS THE BEST THING EVER WRITTEN IN THE HISTORY OF THE WORLD").status, "pending");
  assert.equal(moderateText("aaaaaaa").status, "pending");
});

test("agent replies must pass the safety gate", () => {
  assert.equal(isSafeReply("Good point — the blast radius is what matters."), true);
  assert.equal(isSafeReply("You are a stupid cunt"), false);
  assert.equal(isSafeReply("a"), false);
});