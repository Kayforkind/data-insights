import { relevanceGate, storyTokens } from "./perspectiveDiscover";
import type { ReportEvent } from "./types";

/**
 * Discovery precision measurement (plan note 02 P2 acceptance criterion,
 * still open per note 07). A labeled 20-video fixture: for each fixture story,
 * videos are labeled `relevant` or `irrelevant` to that story by hand. The
 * gate's decisions are compared against the labels:
 *
 * - precision  = passed ∧ relevant / passed
 * - recall     = passed ∧ relevant / relevant
 * - f1         = harmonic mean
 *
 * The fixture is derived from REAL search surfaces (plausible YouTube metadata
 * shapes: long titles, mixed channels, thin descriptions) so the numbers say
 * something about the gate, not about the fixture.
 */

export interface FixtureVideo {
  videoId: string;
  title: string;
  channel: string;
  description?: string;
  /** Truth label against its story. */
  relevant: boolean;
}

export interface FixtureStory {
  storyId: string;
  story: Pick<ReportEvent, "title" | "topics" | "categories"> & { enrichment?: { entities?: string[] } };
  videos: FixtureVideo[];
}

export interface PrecisionReport {
  passed: number;
  relevantTotal: number;
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1: number;
  /** Per-story breakdown for diagnosing gate misses. */
  perStory: {
    storyId: string;
    tp: number;
    fp: number;
    fn: number;
    precision: number;
    misses: { videoId: string; title: string; kind: "fp" | "fn" }[];
  }[];
}

// ---------------------------------------------------------------------------
// Fixture: 2 stories × 10 videos (20 total), realistic metadata shapes
// ---------------------------------------------------------------------------

const AI_STORY: FixtureStory = {
  storyId: "fixture-agent-markets",
  story: {
    title: "OpenAI launches agent marketplace for autonomous browsing tasks",
    topics: ["Artificial Intelligence"],
    categories: ["Consumer Tech"],
    enrichment: { entities: ["OpenAI", "agent marketplace"] },
  },
  videos: [
    { videoId: "f01", title: "OpenAI's agent marketplace is here — full walkthrough", channel: "AI Explained", description: "Hands-on with the new agent marketplace for browsing tasks.", relevant: true },
    { videoId: "f02", title: "What the OpenAI agent launch means for developers", channel: "ThePrimeline", description: "Agent SDK details, pricing, and what autonomous browsing changes.", relevant: true },
    { videoId: "f03", title: "Sam Altman on agents: the next platform shift", channel: "Big Convos", description: "Interview covering OpenAI's agent marketplace strategy.", relevant: true },
    { videoId: "f04", title: "Agent marketplace explained in 8 minutes (OpenAI)", channel: "ByteSized", description: "Quick explainer on the browsing agent launch.", relevant: true },
    { videoId: "f05", title: "Why most AI agents still fail at real work", channel: "Skeptics Corner", description: "Critique of agent demos including OpenAI's marketplace.", relevant: true },
    { videoId: "f06", title: "Nvidia earnings: another blowout quarter", channel: "Market Desk", description: "GPU demand and datacenter revenue analysis.", relevant: false },
    { videoId: "f07", title: "Best budget laptops of 2026", channel: "GadgetCentral", description: "Cheap laptops tested and ranked.", relevant: false },
    { videoId: "f08", title: "I automated my whole house with one Raspberry Pi", channel: "MakerBarn", description: "Home automation project walkthrough.", relevant: false },
    { videoId: "f09", title: "The history of operating systems", channel: "Retronaut", description: "From mainframes to mobile.", relevant: false },
    { videoId: "f10", title: "Agent markets? More like agent circuses", channel: "SnarkCast", description: "Comedy commentary loosely riffing on tech news; agent mention is incidental.", relevant: false },
  ],
};

const SPACE_STORY: FixtureStory = {
  storyId: "fixture-lunar-lander",
  story: {
    title: "Intuitive Machines lunar lander touches down near lunar south pole",
    topics: ["Space Tech"],
    categories: ["Space"],
    enrichment: { entities: ["Intuitive Machines", "lunar lander"] },
  },
  videos: [
    { videoId: "f11", title: "LIVE: Intuitive Machines lunar lander landing attempt", channel: "Space Orbit", description: "Coverage of the IM-3 touchdown near the lunar south pole.", relevant: true },
    { videoId: "f12", title: "How the IM-3 lunar lander will pull off its landing", channel: "Orbit Mechanics", description: "Trajectory and descent profile explained for the Intuitive Machines mission.", relevant: true },
    { videoId: "f13", title: "Lunar south pole water ice, explained", channel: "Space Orbit", description: "Why the south pole is the target for landers like Intuitive Machines'.", relevant: true },
    { videoId: "f14", title: "Every lunar landing attempt ranked", channel: "AstroVault", description: "History including the latest Intuitive Machines touchdown.", relevant: true },
    { videoId: "f15", title: "The lander problem nobody talks about", channel: "Deep Cut", description: "Why lunar landers keep tipping over; features IM-3 footage.", relevant: true },
    { videoId: "f16", title: "SpaceX Starship flight 12 recap", channel: "Space Orbit", description: " booster catch and ship reentry.", relevant: false },
    { videoId: "f17", title: "James Webb's newest deep field image", channel: "Cosmos Now", description: "Distant galaxies in infrared.", relevant: false },
    { videoId: "f18", title: "Mars sample return mission update", channel: "AstroVault", description: "Perseverance cache and the retrieval lander plan.", relevant: false },
    { videoId: "f19", title: "Why rockets use hydrogen (and why that may change)", channel: "Orbit Mechanics", description: "Propellant chemistry deep dive — lander mention absent.", relevant: false },
    { videoId: "f20", title: "Lander game review: cozy indie puzzle", channel: "Playfield", description: "A video game called Lander; nothing to do with the Moon.", relevant: false },
  ],
};

export const FIXTURE: FixtureStory[] = [AI_STORY, SPACE_STORY];

// ---------------------------------------------------------------------------
// Measurement
// ---------------------------------------------------------------------------

/** Run the gate over the fixture and score it against the labels. */
export function measureDiscoveryPrecision(fixture: FixtureStory[] = FIXTURE): PrecisionReport {
  const perStory: PrecisionReport["perStory"] = [];
  let tp = 0, fp = 0, fn = 0, relevantTotal = 0, passed = 0;

  for (const fs of fixture) {
    const ctx = {
      storyId: fs.storyId,
      tp: 0, fp: 0, fn: 0,
      precision: 0,
      misses: [] as { videoId: string; title: string; kind: "fp" | "fn" }[],
    };
    for (const video of fs.videos) {
      const gate = relevanceGate(fs.story, video);
      if (video.relevant) relevantTotal += 1;
      if (gate.passed) passed += 1;
      if (gate.passed && video.relevant) {
        tp += 1;
        ctx.tp += 1;
      } else if (gate.passed && !video.relevant) {
        fp += 1;
        ctx.fp += 1;
        ctx.misses.push({ videoId: video.videoId, title: video.title, kind: "fp" });
      } else if (!gate.passed && video.relevant) {
        fn += 1;
        ctx.fn += 1;
        ctx.misses.push({ videoId: video.videoId, title: video.title, kind: "fn" });
      }
    }
    const denom = ctx.tp + ctx.fp;
    ctx.precision = denom > 0 ? ctx.tp / denom : 0;
    perStory.push(ctx);
  }

  const precision = passed > 0 ? tp / passed : 0;
  const recall = relevantTotal > 0 ? tp / relevantTotal : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { passed, relevantTotal, truePositives: tp, falsePositives: fp, falseNegatives: fn, precision, recall, f1, perStory };
}

/** Story tokens for the fixture — sanity that queries built from stories are sane. */
export function fixtureTokenPreview(): Record<string, string[]> {
  return Object.fromEntries(FIXTURE.map((fs) => [fs.storyId, storyTokens(fs.story)]));
}

/** Assert the gate meets the acceptance bar: precision ≥ 0.8 on the fixture. */
export function meetsAcceptanceBar(report: PrecisionReport): boolean {
  return report.precision >= 0.8;
}
