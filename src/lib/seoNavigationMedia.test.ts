import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStorySlug, extractCanonicalStoryId, storyPath } from "./storySlug";
import { docStore, memoryKvDocStore, setDocStore } from "./storage";
import { mergeStoriesIntoArchive, readStory } from "./storyArchive";
import { ensureCategoryIdeaCoverage } from "./ideaEngine";
import { readIdeas } from "./ideaStore";
import { normalizeStoryViewId } from "./storyViews";
import type { NewsCategory, ReportEvent } from "./types";

function makeStory(id: string, title: string, category: NewsCategory): ReportEvent {
  return {
    id,
    source: id.startsWith("digg-") ? "digg" : "hackernews",
    title,
    url: `https://example.com/${id}`,
    publishedAt: Date.now() - 3_600_000,
    score: 95,
    who: "Industry participant",
    what: title,
    when: "Dec 4, 2026",
    where: "Global",
    why: `Filed under ${category}.`,
    how: "",
    summary: `Summary for ${title}`,
    excerpt: `${title} creates urgent workflow demand for engineering and operations teams.`,
    contentBasis: "rss-excerpt",
    impacts: ["Technology"],
    signals: ["workflow", "compliance"],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Artificial Intelligence"],
    categories: [category],
  };
}

test("buildStorySlug and storyPath emit descriptive SEO slugs containing topic, desk, insights, and canonical id", () => {
  const slug = buildStorySlug({
    id: "digg-0yfvnw7",
    title: "Warren says Huang lied about Nvidia chips in China",
    categories: ["AI", "Politics"],
  });

  assert.ok(slug.includes("warren-says-huang-lied-nvidia-chips"), `unexpected slug: ${slug}`);
  assert.ok(slug.includes("-ai-insights--digg-0yfvnw7"), `missing desk/insights/id suffix: ${slug}`);
  assert.equal(
    storyPath({
      id: "digg-0yfvnw7",
      title: "Warren says Huang lied about Nvidia chips in China",
      categories: ["AI", "Politics"],
    }),
    `/story/${slug}`,
  );
  assert.equal(extractCanonicalStoryId(slug), "digg-0yfvnw7");
  assert.equal(extractCanonicalStoryId("digg-0yfvnw7"), "digg-0yfvnw7");
  assert.equal(extractCanonicalStoryId(encodeURIComponent(slug)), "digg-0yfvnw7");
  assert.equal(normalizeStoryViewId(slug), "digg-0yfvnw7");
});

test("buildStorySlug handles HTML entities and omits redundant desk token when already in headline", () => {
  const slug = buildStorySlug({
    id: "politico-ab12cd3",
    title: "Congress&rsquo;s New AI &amp; Space Policy Bill Advances",
    categories: ["Space"],
  });

  assert.ok(slug.startsWith("congress-new-ai-space-policy-bill-advances"), `unexpected slug: ${slug}`);
  assert.ok(slug.endsWith("-insights--politico-ab12cd3"), `unexpected suffix: ${slug}`);
  assert.ok(!slug.includes("-space-space-"), `duplicate desk token in ${slug}`);
  assert.equal(extractCanonicalStoryId(slug), "politico-ab12cd3");
});

test("readStory resolves both short IDs and full SEO-friendly slugs seamlessly", async () => {
  const prev = docStore();
  const store = memoryKvDocStore();
  setDocStore(store);
  try {
    const story = makeStory(
      "digg-0yfvnw7",
      "Warren says Huang lied about Nvidia chips in China",
      "AI",
    );
    await mergeStoriesIntoArchive([story]);

    const slug = buildStorySlug(story);
    const byShort = await readStory("digg-0yfvnw7");
    const bySlug = await readStory(slug);

    assert.ok(byShort, "expected story by short ID");
    assert.ok(bySlug, "expected story by SEO slug");
    assert.equal(bySlug.id, byShort.id);
    assert.equal(bySlug.title, story.title);
  } finally {
    setDocStore(prev);
  }
});

test("ensureCategoryIdeaCoverage seeds story-grounded ideas across every populated category and is idempotent", async () => {
  const prev = docStore();
  const store = memoryKvDocStore();
  setDocStore(store);
  try {
    const stories: ReportEvent[] = [
      makeStory("pol-1", "Senate committee mandates federal software bill of materials for cloud vendors", "Politics"),
      makeStory("spc-1", "Commercial orbital servicing spacecraft completes autonomous satellite docking", "Space"),
      makeStory("gam-1", "Indie game engine ships real-time multiplayer state sync SDK for studio teams", "Gaming"),
      makeStory("bio-1", "FDA updates decentralized clinical trial telemetry reporting guidance for biotech labs", "Biotech & Health"),
      makeStory("ai-1", "Enterprise LLM gateway benchmarks expose 40% token waste in autonomous coding agents", "AI"),
    ];
    await mergeStoriesIntoArchive(stories);

    const created = await ensureCategoryIdeaCoverage(2);
    assert.equal(created, 5, `expected 1 idea seeded per populated desk, got ${created}`);

    const ideas = await readIdeas();
    const coveredCategories = new Set(ideas.flatMap((i) => i.categories));
    for (const cat of ["Politics", "Space", "Gaming", "Biotech & Health", "AI"] as const) {
      assert.ok(coveredCategories.has(cat), `missing seeded idea for category ${cat}`);
    }

    // Second run must be a fast idempotent no-op.
    const secondRun = await ensureCategoryIdeaCoverage(2);
    assert.equal(secondRun, 0);
  } finally {
    setDocStore(prev);
  }
});
