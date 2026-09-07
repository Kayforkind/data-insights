import { test } from "node:test";
import assert from "node:assert/strict";
import { personSlug, todayIso } from "./inspiration/types";
import type { InspirationPerson } from "./inspiration/types";
import { looksLikePerson } from "./inspiration/pipeline";
import { parseDdgHtml, parseRssItems, isRecent } from "./inspiration/research";
import {
  forecastKeyFor,
  matchForecastSignals,
  sameRewordedForecast,
  titleOverlap,
} from "./inspiration/forecastTracking";
import {
  buildLeaderProfile,
  pairOverlaps,
  sharedSignals,
} from "./inspiration/patterns";

// ---------------------------------------------------------------------------
// personSlug
// ---------------------------------------------------------------------------

test("personSlug: basic name → kebab slug", () => {
  assert.equal(personSlug("Naval Ravikant"), "naval-ravikant");
});

test("personSlug: strips punctuation and apostrophes", () => {
  // Each punctuated token becomes its own segment — deterministic and URL-safe.
  assert.equal(personSlug("Dr. A.P.J. Abdul Kalam"), "dr-a-p-j-abdul-kalam");
  assert.equal(personSlug("Conor O'Rourke"), "conor-orourke");
  assert.equal(personSlug("  Ada   Lovelace "), "ada-lovelace");
});

test("personSlug: bounded length and edge cases", () => {
  assert.equal(personSlug("").length, 0);
  const long = personSlug("a".repeat(100));
  assert.ok(long.length <= 64);
});

test("todayIso: yyyy-mm-dd shape", () => {
  assert.match(todayIso(), /^\d{4}-\d{2}-\d{2}$/);
});

// ---------------------------------------------------------------------------
// looksLikePerson — auto-mode candidate filter
// ---------------------------------------------------------------------------

test("looksLikePerson: accepts real names", () => {
  assert.equal(looksLikePerson("Naval Ravikant"), true);
  assert.equal(looksLikePerson("Sam Altman"), true);
  assert.equal(looksLikePerson("Leonardo da Vinci"), true); // connector particle
  assert.equal(looksLikePerson("Angela Merkel"), true);
});

test("looksLikePerson: rejects products, orgs, and non-names", () => {
  assert.equal(looksLikePerson("Call of Duty"), false); // lowercase "of" not a connector
  assert.equal(looksLikePerson("OpenAI"), false); // single word
  assert.equal(looksLikePerson("Hacker News"), false); // org marker
  assert.equal(looksLikePerson("iPhone 17"), false); // number word
  assert.equal(looksLikePerson(""), false);
  assert.equal(looksLikePerson("X"), false);
});

// ---------------------------------------------------------------------------
// parseDdgHtml — DuckDuckGo HTML result parsing
// ---------------------------------------------------------------------------

test("parseDdgHtml: extracts titles, redirect URLs, and snippets", () => {
  const html = `
    <div>
      <a rel="nofollow" class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Fnaval&rut=abc">Naval Ravikant on wealth</a>
      <a class="result__snippet">The AngelList founder on building wealth while you sleep.</a>
      <a rel="nofollow" class="result__a" href="https://direct.example.org/page">Direct link result</a>
      <a class="result__snippet">A snippet for the second result.</a>
    </div>`;
  const results = parseDdgHtml(html);
  assert.equal(results.length, 2);
  assert.equal(results[0].url, "https://example.com/naval");
  assert.equal(results[0].title, "Naval Ravikant on wealth");
  assert.ok(results[0].snippet.includes("AngelList founder"));
  assert.equal(results[1].url, "https://direct.example.org/page");
});

test("parseDdgHtml: skips non-http and empty-title results", () => {
  const html = `
    <a class="result__a" href="javascript:void(0)">Bad</a>
    <a class="result__a" href="/relative/only">Relative</a>`;
  assert.equal(parseDdgHtml(html).length, 0);
});

// ---------------------------------------------------------------------------
// forecast tracking — keys, rewording match, signal evaluation
// ---------------------------------------------------------------------------

test("forecastKeyFor: stable, normalized, deterministic", () => {
  assert.equal(forecastKeyFor("Distribution  wins"), forecastKeyFor("distribution wins"));
  assert.notEqual(forecastKeyFor("one forecast"), forecastKeyFor("another forecast"));
  assert.match(forecastKeyFor("Anything"), /^fc-[0-9a-z]{6,}$/);
});

test("titleOverlap: treats reworded forecasts as the same, unrelated as different", () => {
  const overlap = titleOverlap(
    "Distribution will outrun spectacle",
    "Distribution outruns spectacle in the next wave",
  );
  assert.ok(overlap >= 0.5, `expected >= 0.5, got ${overlap}`);
  const unrelated = titleOverlap("Distribution will outrun spectacle", "Energy becomes the binding constraint");
  assert.ok(unrelated < 0.5, `expected < 0.5, got ${unrelated}`);
});

test("sameRewordedForecast: merges rewordings, never distinct forecasts that share a company name", () => {
  // A genuine rewording of the same forecast.
  assert.equal(
    sameRewordedForecast("Watch: OpenAI Reboot Series", "Watch: OpenAI Reboot Series Returns"),
    true,
  );
  // Regression: two distinct derived forecasts that share only the "Watch:"
  // prefix and the company name must not merge — the rewording matcher used
  // to overwrite one tracked record with the other's title.
  assert.equal(
    sameRewordedForecast(
      "Watch: Inside OpenAI’s Reboot",
      "Watch: Attorney General Marshall Launches Investigation Into OpenAI and Sam Altman",
    ),
    false,
  );
});

test("matchForecastSignals: hits on two shared words or one distinctive word", () => {
  const forecast = {
    title: "Test forecast",
    forecast: "something will happen",
    learnedFrom: "a pattern",
    signals: ["Product adoption", "Developer retention"],
    horizon: "12-24 months",
    confidence: 60,
  };
  const hit = matchForecastSignals(forecast, [
    {
      source: "web",
      sourceLabel: "Web discovery",
      title: "Product adoption accelerates across developer teams",
      url: "https://example.com/hit",
      publishedAt: Date.now() - 86_400_000,
    },
  ]);
  assert.ok(hit.matchedSignals.includes("Product adoption"));
  assert.equal(hit.evidence[0]?.url, "https://example.com/hit");

  const miss = matchForecastSignals(forecast, [
    {
      source: "web",
      sourceLabel: "Web discovery",
      title: "Unrelated quarterly earnings report",
      url: "https://example.com/miss",
      publishedAt: Date.now() - 86_400_000,
    },
  ]);
  assert.equal(miss.matchedSignals.length, 0);
  assert.equal(miss.evidence.length, 0);
});

// ---------------------------------------------------------------------------
// pattern map — profiles, shared signals, pair overlap (synthetic records)
// ---------------------------------------------------------------------------

function syntheticPerson(
  id: string,
  name: string,
  signals: string[],
  learnedFrom: string,
  lessons: string[],
): InspirationPerson {
  return {
    id,
    name,
    addedBy: "admin",
    status: "ready",
    findings: [],
    sourcesQueried: [],
    featuredOn: null,
    addedAt: 0,
    dossier: {
      tagline: "synthetic",
      whyInspiring: "synthetic profile for tests",
      story: [],
      achievements: [],
      quotes: [],
      predictions: [],
      predictionLedger: [],
      learningForecasts: [
        { title: `${name} forecast`, forecast: "a direction", learnedFrom, signals, horizon: "12-24 months", confidence: 60 },
      ],
      lessons,
      recentSignals: [],
      links: [],
      videos: [],
      commentary: [],
      ideas: [],
      windowDays: 60,
      recentFindingCount: 0,
      researchWindow: { days: 60, from: 0, to: Date.now() },
      videoStudy: { videosFound: 0, captionsRead: 0, commentsRead: 0, metadataOnlyVideos: 0, methods: [], browserUsed: false },
      sourceCoverage: {
        youtube: { status: "no-result", configured: [], methods: [], videos: 0, captions: 0, comments: 0, metadataOnlyVideos: 0 },
        reddit: { status: "no-result", configured: [], methods: [], findings: 0 },
        x: { status: "no-result", configured: [], methods: [], findings: 0 },
        browserUsed: false,
      },
      momentumScore: 50,
      whatToWatch: [],
      model: "test",
      generatedAt: 0,
    },
  };
}

test("pattern map: shared signals cluster across leaders, pairs compute overlap", () => {
  const sam = syntheticPerson("sam-altman", "Sam Altman", ["Compute investment", "Safety disclosures"], "compute-heavy bets", ["Compute is an energy business."]);
  const naval = syntheticPerson("naval-ravikant", "Naval Ravikant", ["Compute investment", "Code and media leverage"], "permissionless leverage", ["Code and media are permissionless leverage."]);

  const profiles = [buildLeaderProfile(sam), buildLeaderProfile(naval)];
  const commons = sharedSignals(profiles);
  assert.equal(commons.length, 1);
  assert.equal(commons[0].signal, "Compute investment");
  assert.equal(commons[0].leaders.length, 2);

  const pairs = pairOverlaps(profiles);
  assert.equal(pairs.length, 1);
  assert.ok(pairs[0].sharedSignals.includes("Compute investment"));
  assert.ok(pairs[0].sharedThemes.length >= 1, "both records mention capital/infrastructure or leverage themes");
});

test("pattern map: reports absence honestly when records share nothing", () => {
  const a = syntheticPerson("leader-a", "Leader A", ["Fungal genomics"], "lab protocols", ["Sequencing pipelines mature."]);
  const b = syntheticPerson("leader-b", "Leader B", ["Reef restoration"], "field methods", ["Coral transplantation scales."]);
  const profiles = [buildLeaderProfile(a), buildLeaderProfile(b)];
  assert.equal(sharedSignals(profiles).length, 0);
  const pairs = pairOverlaps(profiles);
  assert.equal(pairs[0].sharedSignals.length, 0);
});
