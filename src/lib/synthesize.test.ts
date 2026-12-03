import { test } from "node:test";
import assert from "node:assert/strict";
import { storyLead } from "./synthesize";

test("storyLead never produces a doubled auxiliary", () => {
  // The audit's example: a headline that is itself a question, dropped into a
  // template that already asks one.
  assert.equal(storyLead("Is the Samsung Galaxy S24 worth buying?"), "Samsung Galaxy S24 worth buying");
  assert.equal(storyLead("Does Rust need a garbage collector?"), "Rust need a garbage collector");
  assert.equal(storyLead("How do CUDA kernels get scheduled"), "do CUDA kernels get scheduled");
  // Five words, then stop: a lead is a subject, not a sentence.
  assert.equal(storyLead("Why the EU is rewriting the AI Act"), "EU is rewriting the AI");
  for (const title of [
    "Is the Samsung Galaxy S24 worth buying?",
    "Does Rust need a garbage collector?",
    "Can Anthropic sustain its compute spend?",
  ]) {
    assert.doesNotMatch(storyLead(title), /^(is|does|can|will|how|why)\b/i, title);
  }
});

test("storyLead keeps ordinary headlines readable", () => {
  assert.equal(storyLead("Anthropic raises $13B at a $183B valuation"), "Anthropic raises $13B at a");
  assert.equal(storyLead("Nvidia ships a new inference chip"), "Nvidia ships a new inference");
  // Punctuation at the end never leaks into the sentence.
  assert.equal(storyLead("FTC fines Meta over DMA compliance."), "FTC fines Meta over DMA");
});
