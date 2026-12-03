import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScoutReport, SCOUT_QUESTIONS } from "./scoutReport";
import type { ReportEvent } from "./types";

const NOW = Date.UTC(2026, 8, 15, 7, 0, 0);
const hoursAgo = (h: number) => NOW - h * 3_600_000;

function event(over: Partial<ReportEvent>): ReportEvent {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    source: "techcrunch",
    title: "Untitled",
    url: "https://example.com/x",
    publishedAt: hoursAgo(3),
    what: "",
    who: "",
    when: "",
    where: "",
    why: "",
    how: "",
    summary: "",
    contentBasis: "rss-excerpt",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: [],
    categories: ["Business & Finance"],
    ...over,
  } as ReportEvent;
}

const archive: ReportEvent[] = [
  event({
    id: "funding",
    title: "Anthropic raises $13B at a $183B valuation",
    source: "techcrunch",
    score: 320,
    categories: ["Business & Finance"],
    enrichment: {
      model: "groq/openai/gpt-oss-120b",
      summary: "Anthropic closed a $13B round at a $183B post-money valuation.",
      keyPoints: ["$13B raised", "$183B valuation"],
      significance: "Frontier-lab capital keeps compounding, so compute commitments get longer.",
      entities: ["Anthropic"],
      sentiment: "positive",
      impactScore: 88,
      confidence: "high",
      whatToWatch: ["the next compute deal"],
      generatedAt: NOW,
      version: 4,
    } as ReportEvent["enrichment"],
  }),
  event({
    id: "rce",
    title: "Critical RCE in OpenSSH — patch now",
    source: "thehackernews",
    score: 410,
    categories: ["Cybersecurity"],
  }),
  event({
    id: "fluff",
    title: "How to force quit apps on your Mac",
    source: "engadget",
    categories: ["Consumer Tech"],
    contentBasis: "title-only",
  }),
  event({
    id: "dup-a",
    title: "Waymo opens Las Vegas robotaxi service to the public",
    source: "techcrunch",
    categories: ["Robotics & Makers"],
    score: 90,
  }),
  event({
    id: "dup-b",
    title: "Waymo opens its Las Vegas robotaxi service to the public",
    source: "verge",
    categories: ["Robotics & Makers"],
    score: 60,
  }),
];

test("the brief answers all three of its standing questions", () => {
  const brief = buildScoutReport(archive, NOW);
  assert.equal(brief.questions.length, 3);
  assert.deepEqual(
    brief.questions.map((q) => q.question),
    [...SCOUT_QUESTIONS],
  );
  // Every answer is a sentence, not a restatement of the question.
  for (const q of brief.questions) {
    assert.ok(q.answer.length > 40, q.question);
    assert.ok(!q.answer.trim().endsWith("?"), `not left hanging: ${q.answer}`);
  }
});

test("the first answer names the top signal and repeats our own read", () => {
  const brief = buildScoutReport(archive, NOW);
  const first = brief.questions[0];
  assert.match(first.answer, /Anthropic raises \$13B/);
  assert.match(first.answer, /compute commitments get longer/);
  assert.equal(first.evidence[0].id, "funding");
});

test("the risk answer prefers a real risk desk over the loudest story", () => {
  const brief = buildScoutReport(archive, NOW);
  const risk = brief.questions[1];
  // The funding round scores highest, but question two is about exposure, so
  // the OpenSSH patch story answers it.
  assert.match(risk.answer, /OpenSSH/);
  assert.doesNotMatch(risk.answer, /Anthropic/);
  // With no own assessment, it says so rather than inventing a view.
  assert.match(risk.answer, /have not assessed it ourselves/);
});

test("near-duplicates are clustered, and the cluster names every source", () => {
  const brief = buildScoutReport(archive, NOW);
  const waymo = brief.signals.filter((s) => /Waymo/.test(s.title));
  assert.equal(waymo.length, 1, "one card for the event");
  assert.deepEqual(waymo[0].alsoOn, ["The Verge"]);
  const cluster = brief.clusters.find((c) => /Waymo/.test(c.title));
  assert.ok(cluster);
  assert.deepEqual(cluster.sources, ["TechCrunch", "The Verge"]);
  assert.equal(brief.coverage.clustered, 1);
});

test("a consumer how-to is scored but never seated on the board", () => {
  const brief = buildScoutReport(archive, NOW);
  assert.ok(
    !brief.signals.some((s) => /force quit/.test(s.title)),
    "the how-to must not appear in the brief",
  );
  assert.ok(
    !brief.questions[0].answer.includes("force quit"),
    "nor be named as one of the morning's signals",
  );
  assert.equal(brief.coverage.suppressed, 1);
});

test("the ignore list is counted, named, and reasoned", () => {
  const brief = buildScoutReport(archive, NOW);
  const third = brief.questions[2];
  assert.match(third.answer, /1 of 5 ingested stories/);
  assert.equal(brief.coverage.skipped, 1);
  assert.equal(brief.skipped.length, 1);
  assert.match(brief.skipped[0].title, /force quit/);
  assert.match(brief.skipped[0].reason, /consumer product content/);
});

test("an empty archive says so instead of inventing a morning", () => {
  const brief = buildScoutReport([], NOW);
  assert.equal(brief.signals.length, 0);
  assert.match(brief.questions[0].answer, /Nothing cleared the bar/);
  assert.equal(brief.coverage.considered, 0);
});

test("the board respects its limit while the counts describe everything", () => {
  // Distinct headlines: clustering would (correctly) fold near-identical ones
  // into a single card, and this test is about the board's size limit.
  const places = [
    "Texas", "Ohio", "Arizona", "Nevada", "Georgia", "Iowa", "Kansas", "Utah",
    "Oregon", "Virginia", "Alabama", "Montana", "Wyoming", "Idaho", "Maine",
    "Vermont", "Kentucky", "Tennessee", "Missouri", "Arkansas",
  ];
  const many = Array.from({ length: 20 }, (_, i) =>
    event({
      id: `s${i}`,
      title: `Grid operator in ${places[i]} signs a record interconnection agreement`,
      categories: ["Climate & Energy"],
      url: `https://example.com/power-${i}`,
      publishedAt: hoursAgo(i),
    }),
  );
  const brief = buildScoutReport(many, NOW, 5);
  assert.equal(brief.signals.length, 5);
  assert.equal(brief.coverage.considered, 20);
  assert.ok(brief.coverage.clustered < 20, "distinct headlines stay distinct cards");
});

test("confidence is the assessment's own read, and the reason says who else has it", () => {
  const brief = buildScoutReport(archive, NOW);
  const funding = brief.signals.find((s) => s.id === "funding");
  assert.ok(funding);
  assert.equal(funding.confidence, "high");
  assert.match(funding.confidenceReason, /excerpt/);
  assert.match(funding.confidenceReason, /single desk, uncorroborated/);
});

test("a headline-only story cannot carry weight, whatever we claim about it", () => {
  const thin = event({
    id: "thin",
    title: "Foo launches a developer platform for agent evaluations",
    source: "hackernews",
    contentBasis: "title-only",
    categories: ["Software & Dev"],
    enrichment: {
      model: "groq/openai/gpt-oss-120b",
      summary: "s",
      keyPoints: [],
      significance: "this claims a real shift",
      entities: [],
      sentiment: "positive",
      impactScore: 70,
      confidence: "high",
      whatToWatch: [],
      generatedAt: NOW,
      version: 4,
    } as ReportEvent["enrichment"],
  });
  const brief = buildScoutReport([thin], NOW);
  assert.equal(brief.signals[0].confidence, "low");
  assert.match(brief.signals[0].confidenceReason, /headline only/);
});

test("the deterministic fallback never prints as our own reading", () => {
  const stub = event({
    id: "stub",
    title: "Nvidia signs a multi-year supply agreement with a foundry",
    score: 300,
    categories: ["Business & Finance"],
    enrichment: {
      model: "deterministic",
      summary: "teaser",
      keyPoints: ["templated prompt"],
      significance: "business & finance signal(s) detected from techcrunch",
      entities: [],
      sentiment: "neutral",
      impactScore: 40,
      confidence: "high",
      whatToWatch: ["track business & finance announcements"],
      generatedAt: NOW,
      version: 4,
    } as ReportEvent["enrichment"],
  });
  const brief = buildScoutReport([stub], NOW);
  const signal = brief.signals[0];
  assert.equal(signal.why, null, "a placeholder is not our reading");
  assert.doesNotMatch(signal.watch, /track business & finance announcements/);
  // No assessment and one desk: an excerpt we have not read is not evidence.
  assert.equal(signal.confidence, "low");
  assert.match(signal.confidenceReason, /not assessed by us/);
});

test("the watch line is the model's when it wrote one, and the evidence gap when it did not", () => {
  const withModel = buildScoutReport([archive[0]], NOW).signals[0];
  assert.equal(withModel.watch, "the next compute deal");

  const single = buildScoutReport(
    [event({ id: "one", title: "A grid operator signs a record interconnection deal", categories: ["Climate & Energy"] })],
    NOW,
  ).signals[0];
  assert.match(single.watch, /permitting or procurement filing/);
  assert.match(single.watch, /One desk only/);

  const corroborated = buildScoutReport(archive, NOW).signals.find((s) => /Waymo/.test(s.title));
  assert.ok(corroborated);
  assert.match(corroborated.watch, /2 desks have the headline/);
});
