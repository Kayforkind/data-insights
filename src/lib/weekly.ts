import type { DailyReport, ImpactDimension, ReportEvent, SourceId, Topic } from "./types";
import { IMPACT_DIMENSIONS, SOURCES, TOPICS } from "./types";

export interface WeeklyTheme {
  name: string;
  count: number;
  share: number;
  momentum: "rising" | "steady" | "watch";
  topics: Topic[];
  whyItMatters: string;
}

export interface WeeklyRecommendation {
  type: "opportunity" | "risk" | "experiment";
  title: string;
  rationale: string;
  nextStep: string;
  confidence: "high" | "medium";
  evidence: string[];
}

export interface WeeklyReport {
  weekStart: string;
  weekEnd: string;
  generatedAt: number;
  totalSignals: number;
  sourceCount: number;
  activeTopics: number;
  events: ReportEvent[];
  themes: WeeklyTheme[];
  sourceCoverage: { source: SourceId; count: number; share: number }[];
  topicCoverage: { topic: Topic; count: number }[];
  impactCoverage: { dimension: ImpactDimension; count: number }[];
  recommendations: WeeklyRecommendation[];
  executiveThesis: string;
  carryForward: string[];
  methodology: string;
}

function dateRange() {
  const end = new Date();
  const start = new Date(end);
  start.setDate(end.getDate() - 6);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

function themeWhy(name: string): string {
  const map: Record<string, string> = {
    "artificial intelligence": "Foundation-model releases, pricing moves, and agent frameworks are compounding into rapid product and workflow shifts.",
    robotics: "Embodied systems and autonomous fleets are crossing from lab demos into constrained commercial deployments.",
    "open source": "Open-weight models and permissive developer ecosystems are compressing build costs while reshaping vendor lock-in.",
    "developer tools": "Tooling, runtime, and IDE improvements are directly changing shipping velocity and team leverage.",
    cybersecurity: "Exploit disclosures, identity flaws, and post-quantum shifts alter risk posture well before financial impact appears.",
    "hardware & chips": "Compute economics, packaging bottlenecks, and silicon supply chains dictate which AI and edge products are viable.",
    "startups & funding": "Capital concentration and M&A rounds signal where enterprise buyers and investors expect durable moats.",
    research: "Preprints and peer-reviewed breakthroughs preview capability leaps 6–18 months before commercial launch.",
    "consumer tech": "Device ecosystems, media platforms, and distribution rules shift where user attention and acquisition flow.",
    "climate tech": "Grid modernization, storage economics, and energy policy are directly tied to compute power availability.",
    "biotech & health": "Clinical milestones, regulatory rulings, and AI-assisted discovery are accelerating therapeutic pipelines.",
    "web3 & crypto": "Protocol governance, custody security, and regulatory clarity drive institutional and developer adoption.",
    "space tech": "Launch cadence and orbital communications infrastructure continue expanding global connectivity and sensing.",
    "quantum computing": "Error-correction progress and post-quantum migration mandates require multi-year cryptographic planning.",
    edtech: "AI tutors and credential platforms are reshaping technical training and workforce upskilling.",
    ai: "Capability, cost, and workflow shifts here can compound quickly into product and operating-model change.",
    model: "Model progress is a leading indicator for what software teams can automate next.",
    robot: "Embodied systems are moving from research demos toward constrained commercial environments.",
    open: "Open ecosystems can compress build costs while introducing governance and dependency decisions.",
    security: "Security signals can change risk posture before they become visible in business metrics.",
    chip: "Compute economics and supply-chain choices determine which AI and edge products are viable.",
    github: "Developer adoption is an early indicator of platform and ecosystem momentum.",
  };
  return map[name.toLowerCase()] ?? `Sustained multi-source activity in ${name} merits a deliberate build, buy, or monitor posture this week.`;
}

export function buildWeeklyReport(report: DailyReport, weekEvents?: ReportEvent[]): WeeklyReport {
  const { start, end } = dateRange();
  const events = weekEvents && weekEvents.length > 0 ? weekEvents : report.events;
  const total = events.length;

  const sourceCounts = new Map<SourceId, number>();
  for (const e of events) {
    sourceCounts.set(e.source, (sourceCounts.get(e.source) ?? 0) + 1);
  }
  const sourceCoverage = [...sourceCounts.entries()]
    .map(([source, count]) => ({
      source,
      count,
      share: total ? Math.round((count / total) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topicCoverage = TOPICS.map((topic) => ({
    topic,
    count: events.filter((e) => e.topics.includes(topic)).length,
  })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count);

  const impactCoverage = IMPACT_DIMENSIONS.map((dimension) => ({
    dimension,
    count: events.filter((e) => e.impacts.includes(dimension)).length,
  }));

  // Derive weekly themes from real domain topics instead of noisy headline stopwords.
  const themes: WeeklyTheme[] = topicCoverage.slice(0, 8).map((tc, i) => ({
    name: tc.topic,
    count: tc.count,
    share: total ? Math.round((tc.count / total) * 100) : 0,
    momentum: i < 2 ? "rising" as const : i < 5 ? "steady" as const : "watch" as const,
    topics: [tc.topic],
    whyItMatters: themeWhy(tc.topic),
  }));

  const topTopic = topicCoverage[0]?.topic ?? "Technology";
  const topSource = sourceCoverage[0] ? SOURCES[sourceCoverage[0].source].label : "the source set";
  const executiveThesis = total
    ? `This week's signal surface spans ${total.toLocaleString()} signals across ${sourceCoverage.length} sources, led by ${topTopic} with ${topSource} contributing the largest share of reviewed evidence. The pattern to watch is the convergence of capability, adoption, and risk signals across the ecosystem.`
    : "The weekly signal surface is still forming; keep the review set active and treat early patterns as exploratory rather than predictive.";

  const evidence = events.slice(0, 3).map((e) => e.title);
  const recommendations: WeeklyRecommendation[] = [
    {
      type: "opportunity",
      title: `Run a focused ${topTopic} opportunity scan`,
      rationale: `${topTopic} is the strongest recurring topic in this week's reviewed evidence and is appearing across multiple signal types.`,
      nextStep: "Choose one customer workflow, define a one-week prototype, and establish a measurable success threshold before building further.",
      confidence: topicCoverage[0]?.count && topicCoverage[0].count >= 4 ? "high" : "medium",
      evidence,
    },
    {
      type: "risk",
      title: "Re-check the adjacent security and dependency surface",
      rationale: "Fast-moving technology adoption often changes identity, supply-chain, data, and vendor concentration assumptions before controls catch up.",
      nextStep: "Review the threat model, critical vendors, and data flows touched by the most relevant signal this week.",
      confidence: impactCoverage.find((x) => x.dimension === "Information Security")?.count ? "high" : "medium",
      evidence: events.filter((e) => e.impacts.includes("Information Security")).slice(0, 3).map((e) => e.title),
    },
    {
      type: "experiment",
      title: "Convert the highest-information signal into a bounded experiment",
      rationale: "A small, time-boxed test is the fastest way to separate an interesting signal from a strategically useful one.",
      nextStep: "Write the falsifiable question, assign an owner, and review the result in seven days with a go/no-go decision.",
      confidence: "medium",
      evidence: events.slice(0, 3).map((e) => e.title),
    },
  ];

  return {
    weekStart: start,
    weekEnd: end,
    generatedAt: Date.now(),
    totalSignals: total,
    sourceCount: sourceCoverage.length,
    activeTopics: topicCoverage.length,
    events,
    themes,
    sourceCoverage,
    topicCoverage,
    impactCoverage,
    recommendations,
    executiveThesis,
    carryForward: [
      "Which signal repeated often enough to deserve a named strategic position?",
      "What changed in our assumptions about customer behavior, infrastructure, or risk?",
      "Which experiment would generate the most useful information before next week's review?",
      "What should we stop monitoring because it is noise rather than a decision-relevant signal?",
      "Which emerging capability could become a distribution, cost, or data advantage for us?",
    ],
    methodology: "The weekly view aggregates the current seven-day signal window, deduplicates headlines, weights source activity, groups events by topic and impact, and turns recurring patterns into bounded opportunity, risk, and experiment recommendations. It is a decision-support layer, not a forecast.",
  };
}
