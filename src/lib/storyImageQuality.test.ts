import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyStoryImagePlan,
  looksTinyImage,
  isWeakStoryImage,
  needsStoryArt,
  planStoryArt,
  planStoryImages,
  storyArtWorklist,
  storyImageKey,
} from "./storyImageQuality";

// The weak cases are taken verbatim from the deployed portal API, where they
// rendered as blank-looking tiles on the homepage.
const LIVE_CHROME = [
  "https://techcrunch.com/wp-content/uploads/2026/05/tc-lockup-hp.svg",
  "https://news.ycombinator.com/y18.svg",
  "https://endpoints.news/wp-content/uploads/2025/03/News-Briefing-Social-and-Tile.jpg",
];

// A generic newsroom social tile: unique-looking name, but the same file on
// every story that outlet publishes — the repeat rule has to catch it.
const LIVE_SOCIAL_TILE = "https://www.statnews.com/wp-content/uploads/2015/11/PHARMALOT_LITTLE-copy-1024x576.jpg";

// Real photographs observed on live cards. GitHub's generated repository
// tiles used to be listed here — they are 1200×600 and carry no filename, so
// nothing caught them, but they are a white card with the repo name typed on
// it: see the repository-card test below for why they are now rejected.
const LIVE_PHOTOS = [
  "https://www.gadgetreview.com/wp-content/uploads/Starlinks-Signal-Leakage.jpg",
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a7/1515_Third_Street.jpg/960px-1515_Third_Street.jpg",
  "https://www.firecrawl.dev/images/blog/ai-software-factory/ai-software-factory.webp",
];

test("isWeakStoryImage: brand marks, social tiles and placeholders are weak", () => {
  for (const url of LIVE_CHROME) {
    assert.equal(isWeakStoryImage(url), true, url);
  }
  assert.equal(isWeakStoryImage("https://x.com/static/placeholder.png"), true);
  assert.equal(isWeakStoryImage("https://x.com/og-default.jpg"), true);
  assert.equal(isWeakStoryImage("https://x.com/assets/og_image_default.png"), true);
  // Deep CMS header & social-card banners (observed returning 520s & generic marks live).
  assert.equal(
    isWeakStoryImage(
      "https://fred.stlouisfed.org/-/media/Project/FRED-Blogs/Sites/FRED-Blog/Header/FRED.png",
    ),
    true,
  );
  assert.equal(
    isWeakStoryImage(
      "https://www.canada.ca/content/dam/ircc/images/twittercard/ircc-news-card.jpg",
    ),
    true,
  );
});

test("looksTinyImage: a declared width too small for a card is not a picture", () => {
  // The regression that left the front page blank: Next.js's own optimiser URL.
  assert.equal(looksTinyImage("https://www.autom.dev/_next/image?url=%2Fimages%2Fg2.webp&w=32&q=75"), true);
  assert.equal(looksTinyImage("https://cdn.example.com/pic.jpg?width=300"), true);
  assert.equal(looksTinyImage("https://cdn.example.com/pic.jpg?w=1200"), false);
  assert.equal(looksTinyImage("https://cdn.example.com/pic.jpg?width=1600&h=900"), false);
  // CMS-generated squares are thumbs; real photo dimensions are not.
  assert.equal(looksTinyImage("https://cdn.example.com/photo-150x150.jpg"), true);
  assert.equal(looksTinyImage("https://cdn.example.com/photo-1024x768.jpg"), false);
  assert.equal(looksTinyImage("https://cdn.example.com/photo.jpg"), false);
});

test("isWeakStoryImage: thumbnail-shaped URLs are weak even with a clean filename", () => {
  assert.equal(isWeakStoryImage("https://www.autom.dev/_next/image?url=%2Fimages%2Fg2.webp&w=32&q=75"), true);
  assert.equal(isWeakStoryImage("https://cdn.example.com/thumb/hero.jpg"), true);
  assert.equal(isWeakStoryImage("https://cdn.example.com/avatars/jane.jpg"), true);
  assert.equal(isWeakStoryImage("https://cdn.example.com/1x1.gif"), true);
  // Chrome directories count near the root, but only as exact segments…
  assert.equal(isWeakStoryImage("https://cdn.example.com/thumbs/hero.jpg"), true);
  assert.equal(isWeakStoryImage("https://cdn.example.com/logos/mark.png"), true);
  assert.equal(isWeakStoryImage("https://cdn.example.com/media/thumbs/hero.jpg"), true);
  // …and never deep in a path: Wikimedia serves real photos from commons/thumb.
  assert.equal(
    isWeakStoryImage("https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/City.jpg/960px-City.jpg"),
    false,
  );
  // …never as substrings of a slug, which is what would make real photos
  // disappear from stories about social media or icons.
  assert.equal(isWeakStoryImage("https://cdn.example.com/blog/social-media-report/cover.jpg"), false);
  assert.equal(isWeakStoryImage("https://cdn.example.com/2026/why-icons-matter/hero.jpg"), false);
  // A filename that merely starts with "small" must not trip the gate either.
  assert.equal(isWeakStoryImage("https://cdn.example.com/small-business-guide.jpg"), false);
  assert.equal(isWeakStoryImage("https://cdn.example.com/pixel-art-cover.png"), false);
});

test("isWeakStoryImage: real photography and artwork survive", () => {
  for (const url of LIVE_PHOTOS) {
    assert.equal(isWeakStoryImage(url), false, url);
  }
  // Token matching, not substring matching: "silicon" must not trip "icon".
  assert.equal(isWeakStoryImage("https://cdn.example.com/silicon-valley-housing.png"), false);
  assert.equal(isWeakStoryImage("https://cdn.example.com/catalog-photo.jpg"), false);
  assert.equal(isWeakStoryImage(undefined), false);
  assert.equal(isWeakStoryImage(""), false);
});

test("planStoryImages: a newsroom social tile shows once, then becomes art", () => {
  const stories = [1, 2, 3].map((n) => ({
    id: `stat-${n}`,
    imageUrl: LIVE_SOCIAL_TILE,
  }));
  const { keep, drop } = planStoryImages(stories);
  assert.deepEqual([...keep.keys()], ["stat-1"]);
  assert.equal(drop.get("stat-2"), "duplicate");
  assert.equal(drop.get("stat-3"), "duplicate");
});

test("storyImageKey: resize params, casing and trailing slash do not split one picture", () => {
  assert.equal(
    storyImageKey("https://Thumb.Wikimedia.org/wikipedia/x.jpg?w=1200"),
    storyImageKey("https://thumb.wikimedia.org/wikipedia/x.jpg"),
  );
  assert.equal(
    storyImageKey("https://www.statnews.com/a/photo.jpg"),
    storyImageKey("https://statnews.com/a/photo.jpg"),
  );
  assert.notEqual(storyImageKey("https://a.com/one.jpg"), storyImageKey("https://a.com/two.jpg"));
});

test("planStoryImages: weak images drop, repeats fall to the second story", () => {
  const stories = [
    { id: "weak", imageUrl: "https://news.ycombinator.com/y18.svg" },
    { id: "first", imageUrl: "https://cdn.example.com/photo.jpg" },
    { id: "repeat", imageUrl: "https://cdn.example.com/photo.jpg?w=1200" },
    { id: "none" },
  ];
  const { keep, drop } = planStoryImages(stories);
  assert.deepEqual([...keep.keys()], ["first"]);
  assert.equal(keep.get("first"), "https://cdn.example.com/photo.jpg");
  assert.equal(drop.get("weak"), "weak");
  assert.equal(drop.get("repeat"), "duplicate");
  assert.equal(drop.has("none"), false);
});

test("applyStoryImagePlan: rejected images are removed, input is untouched", () => {
  const stories = [
    { id: "a", imageUrl: "https://x.com/logo.png" },
    { id: "b", imageUrl: "https://x.com/real.jpg" },
  ];
  const planned = applyStoryImagePlan(stories);
  assert.equal(planned[0].imageUrl, undefined);
  assert.equal(planned[1].imageUrl, "https://x.com/real.jpg");
  assert.equal(stories[0].imageUrl, "https://x.com/logo.png");
});

test("needsStoryArt: imageless and weak-image stories both need painting", () => {
  assert.equal(needsStoryArt({}), true);
  assert.equal(needsStoryArt({ imageUrl: "https://x.com/logo.png" }), true);
  assert.equal(needsStoryArt({ imageUrl: "https://x.com/photo.jpg" }), false);
});

test("storyArtWorklist: reasons add up to the pending queue", () => {
  const stories = [
    { id: "photo", imageUrl: "https://cdn.example.com/photo.jpg" },
    { id: "weak", imageUrl: "https://x.com/logo.svg" },
    { id: "repeat", imageUrl: "https://cdn.example.com/photo.jpg" },
    { id: "none" },
    { id: "briefed", storyImagePrompt: "hard instructions" },
  ];
  const { items, counts } = storyArtWorklist(stories);
  assert.deepEqual(
    items.map((i) => [i.id, i.reason]),
    [
      ["weak", "weak"],
      ["repeat", "duplicate"],
      ["none", "missing"],
      ["briefed", "briefed"],
    ],
  );
  assert.equal(counts.photos, 1);
  assert.equal(counts.total, 5);
  assert.equal(counts.weak + counts.duplicate + counts.missing + counts.briefed, 4);
});

test("isWeakStoryImage: generated repository cards are not pictures", () => {
  // GitHub renders the repo name onto a white tile: a valid 1200×600 image
  // with no filename, and the classic "text with no picture" card.
  assert.equal(
    isWeakStoryImage("https://opengraph.githubassets.com/1/NousResearch/hermes-agent"),
    true,
  );
  // A real photograph hosted by GitHub is still a photograph.
  assert.equal(
    isWeakStoryImage("https://user-images.githubusercontent.com/1/12345/screenshot.png"),
    false,
  );
  assert.equal(isWeakStoryImage("https://cdn.example.com/2026/03/dario-amodei.jpg"), false);
});

test("planStoryArt: queue covers missing, weak and repeated images", () => {
  const stories = [
    { id: "weak", imageUrl: "https://news.ycombinator.com/y18.svg" },
    { id: "first", imageUrl: "https://cdn.example.com/photo.jpg" },
    { id: "repeat", imageUrl: "https://cdn.example.com/photo.jpg" },
    { id: "none" },
    { id: "briefed", storyImagePrompt: "already briefed" },
  ];
  const { candidates, usedKeys } = planStoryArt(stories);
  assert.deepEqual(
    candidates.map((s) => s.id),
    ["weak", "repeat", "none"],
  );
  // The kept photo is reserved so the resolver never hands it out again.
  assert.equal(usedKeys.has("cdn.example.com/photo.jpg"), true);
  assert.equal(usedKeys.has("news.ycombinator.com/y18.svg"), false);
});
