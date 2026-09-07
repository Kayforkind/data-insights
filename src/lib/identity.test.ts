import { test } from "node:test";
import assert from "node:assert/strict";
import { authorSlug, contributorHref, isAuthorSlug, readerHref } from "./identity";

test("authorSlug is url-safe and collapses punctuation", () => {
  assert.equal(authorSlug("Ada Commit"), "ada-commit");
  assert.equal(authorSlug("  Alex  "), "alex");
  assert.equal(authorSlug("Jean-Luc!"), "jean-luc");
  assert.equal(authorSlug(""), "reader");
  assert.equal(authorSlug("@@@"), "reader");
});

test("reader and contributor hrefs stay on their routes", () => {
  assert.equal(readerHref("Nadia Chen"), "/readers/nadia-chen");
  assert.equal(contributorHref("ada-commit"), "/agents/ada-commit");
});

test("isAuthorSlug rejects empty and unsafe values", () => {
  assert.equal(isAuthorSlug("ada-commit"), true);
  assert.equal(isAuthorSlug("reader"), true);
  assert.equal(isAuthorSlug(""), false);
  assert.equal(isAuthorSlug("../etc"), false);
  assert.equal(isAuthorSlug("Ada Commit"), false);
});
