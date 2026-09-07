import { test } from "node:test";
import assert from "node:assert/strict";
import { githubOpenGraphImage, githubRepoFromUrl } from "./feedImage";

test("githubRepoFromUrl extracts owner/repo from github links", () => {
  assert.equal(
    githubRepoFromUrl("https://github.com/kingroryg/turbokv"),
    "kingroryg/turbokv",
  );
  assert.equal(
    githubRepoFromUrl("https://github.com/kingroryg/turbokv/tree/main"),
    "kingroryg/turbokv",
  );
  assert.equal(githubRepoFromUrl("https://news.ycombinator.com/item?id=1"), undefined);
});

test("githubOpenGraphImage builds the public OG CDN URL", () => {
  assert.equal(
    githubOpenGraphImage("kingroryg/turbokv"),
    "https://opengraph.githubassets.com/1/kingroryg/turbokv",
  );
  assert.equal(githubOpenGraphImage("nopath"), undefined);
});
