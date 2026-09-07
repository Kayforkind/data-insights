/**
 * Cross-leader pattern map — computed from the actual stored record, never
 * invented. For each ready leader with a dossier we collect the
 * pattern-bearing text (wing repeating move, work-room patterns, beliefs,
 * lessons; dossier forecasts, learned-from lines, and watch signals) and
 * then:
 *
 * - cluster the watch signals that more than one leader is tracking;
 * - map recurring themes (keyword match over the stored text, one
 *   representative sentence per leader, quoted from the record);
 * - compute per-pair overlap so two records can be read side by side;
 * - report honestly when nothing overlaps (empty arrays, not filler).
 */
import type { InspirationPerson } from "./types";
import { getWing } from "./wing";

/** One leader's pattern-bearing record, flattened for matching. */
export interface LeaderPatternProfile {
  id: string;
  name: string;
  /** True when a curated wing exists for this slug. */
  hasWing: boolean;
  /** The career-level repeating move: wing citation first, dossier-derived otherwise. */
  repeatingMove: string | null;
  repeatingMoveSource: "wing" | "dossier";
  /** Watch signals tracked by this leader's forecast ledger. */
  signals: string[];
  /** Pattern text collected from wing + dossier, quoted verbatim for themes. */
  text: string[];
}

/** A watch signal tracked by more than one leader's ledger. */
export interface SharedSignal {
  signal: string;
  leaders: { id: string; name: string }[];
}

/** A recurring theme found in two or more leaders' records. */
export interface ThemeMatch {
  theme: { id: string; label: string };
  leaders: { profile: LeaderPatternProfile; snippet: string }[];
}

/** Overlap between one pair of leaders. */
export interface PairOverlap {
  a: { id: string; name: string };
  b: { id: string; name: string };
  sharedSignals: string[];
  sharedThemes: string[];
}

/** Themes are matched against a small curated lexicon — matched by keyword
 * over the stored record, never generated. A theme exists on this page only
 * when two or more leaders' records actually mention it. */
const THEME_DEFS: { id: string; label: string; keywords: string[] }[] = [
  { id: "capital", label: "Capital & compute infrastructure", keywords: ["compute", "capital", "infrastructure", "energy", "investment", "datacenter", "data center", "gigawatt"] },
  { id: "leverage", label: "Leverage & compounding", keywords: ["leverage", "permissionless", "compounding", "amplify", "amplification", "multiplier", "network effects"] },
  { id: "governance", label: "Governance & control", keywords: ["governance", "control", "oversight", "board", "regulation", "regulatory", "institution"] },
  { id: "safety", label: "Safety & disclosure", keywords: ["safety", "disclosure", "disclosures", "alignment", "risk", "warning"] },
  { id: "distribution", label: "Distribution & media", keywords: ["distribution", "media", "audience", "channel", "reach", "surface", "curriculum"] },
  { id: "agents", label: "Agents & automation", keywords: ["agent", "agents", "automation", "autonomy", "workforce", "software engineer"] },
  { id: "talent", label: "Talent networks", keywords: ["talent", "portfolio", "founders", "mentor", "alumni", "ecosystem", "network"] },
  { id: "energy", label: "Energy & physical buildout", keywords: ["energy", "power", "fusion", "nuclear", "solar", "grid"] },
  { id: "openness", label: "Open vs. closed systems", keywords: ["open source", "open-source", "open model", "closed model", "proprietary", "openness"] },
];

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "their", "they",
  "them", "then", "than", "when", "what", "which", "will", "would", "have",
  "has", "had", "been", "were", "are", "was", "not", "but", "its", "his",
  "her", "him", "she", "who", "how", "why", "all", "any", "can", "may", "more",
  "most", "other", "some", "such", "only", "over", "also", "just", "being",
  "does", "did", "doing", "done", "each", "very", "much", "where", "while",
]);

function normalizeSignal(signal: string): string {
  return signal.trim().toLowerCase();
}

function tokenize(text: string): string[] {
  const words = (text || "").match(/[a-zA-Z][a-zA-Z'-]{2,}/g) || [];
  return words.map((w) => w.toLowerCase()).filter((w) => !STOPWORDS.has(w));
}

/** Collect every pattern-bearing string from wing + dossier, quoted verbatim. */
function collectPatternText(person: InspirationPerson, wing: ReturnType<typeof getWing>): string[] {
  const out: string[] = [];
  const dossier = person.dossier;
  if (wing) {
    if (wing.induction.repeatingMove) out.push(wing.induction.repeatingMove);
    for (const room of wing.workRooms || []) {
      if (room.pattern) out.push(room.pattern);
    }
    for (const belief of wing.mind?.beliefs || []) out.push(belief.belief);
    for (const lesson of wing.mind?.lessons || []) {
      if (lesson.copyWhen) out.push(lesson.copyWhen);
      if (lesson.doNotCopyWhen) out.push(lesson.doNotCopyWhen);
    }
  }
  if (dossier) {
    for (const fc of dossier.learningForecasts || []) {
      if (fc.learnedFrom) out.push(fc.learnedFrom);
      if (fc.forecast) out.push(fc.forecast);
    }
    for (const lesson of dossier.lessons || []) out.push(lesson);
  }
  return out.filter((t) => t && t.trim().length > 0);
}

/** Build one leader's flat profile from their stored record. */
export function buildLeaderProfile(person: InspirationPerson): LeaderPatternProfile {
  const wing = getWing(person.id);
  const signals: string[] = [];
  for (const fc of person.dossier?.learningForecasts || []) {
    for (const signal of fc.signals || []) {
      if (signal && !signals.some((s) => normalizeSignal(s) === normalizeSignal(signal))) {
        signals.push(signal);
      }
    }
  }

  const wingMove = wing?.induction.repeatingMove || null;
  const dossierMove = person.dossier?.learningForecasts?.[0]?.learnedFrom || null;
  const repeatingMove = wingMove || dossierMove;

  return {
    id: person.id,
    name: person.name,
    hasWing: Boolean(wing),
    repeatingMove,
    repeatingMoveSource: wingMove ? "wing" : "dossier",
    signals,
    text: collectPatternText(person, wing),
  };
}

/** Watch signals tracked by more than one leader's ledger. */
export function sharedSignals(profiles: LeaderPatternProfile[]): SharedSignal[] {
  const owners = new Map<string, { display: string; leaders: { id: string; name: string }[] }>();
  for (const profile of profiles) {
    const seen = new Set<string>();
    for (const signal of profile.signals) {
      const key = normalizeSignal(signal);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (!owners.has(key)) owners.set(key, { display: signal, leaders: [] });
      owners.get(key)!.leaders.push({ id: profile.id, name: profile.name });
    }
  }
  return [...owners.values()]
    .filter((entry) => entry.leaders.length > 1)
    .sort((a, b) => b.leaders.length - a.leaders.length || a.display.localeCompare(b.display))
    .map((entry) => ({ signal: entry.display, leaders: entry.leaders }));
}

/** Which curated themes one profile's record mentions, with the best sentence. */
function themesForProfile(profile: LeaderPatternProfile): Map<string, string> {
  const hits = new Map<string, string>();
  const corpus = [...profile.signals, ...profile.text];
  for (const def of THEME_DEFS) {
    let best: { score: number; text: string } | null = null;
    for (const entry of corpus) {
      const lower = entry.toLowerCase();
      let score = 0;
      for (const keyword of def.keywords) {
        if (lower.includes(keyword)) score += 1;
      }
      if (score > 0 && (!best || score > best.score || (score === best.score && entry.length > best.text.length))) {
        best = { score, text: entry };
      }
    }
    if (best) hits.set(def.id, best.text);
  }
  return hits;
}

/** Recurring themes matched in two or more leaders' records. */
export function themeMap(profiles: LeaderPatternProfile[]): ThemeMatch[] {
  const byProfile = profiles.map((profile) => ({ profile, themes: themesForProfile(profile) }));
  const matches: ThemeMatch[] = [];
  for (const def of THEME_DEFS) {
    const leaders = byProfile
      .filter(({ themes }) => themes.has(def.id))
      .map(({ profile, themes }) => ({ profile, snippet: themes.get(def.id)! }));
    if (leaders.length >= 2) {
      matches.push({ theme: { id: def.id, label: def.label }, leaders });
    }
  }
  return matches.sort((a, b) => b.leaders.length - a.leaders.length);
}

/** Per-pair overlap, so any two records can be read side by side. */
export function pairOverlaps(profiles: LeaderPatternProfile[]): PairOverlap[] {
  const pairs: PairOverlap[] = [];
  for (let i = 0; i < profiles.length; i++) {
    for (let j = i + 1; j < profiles.length; j++) {
      const a = profiles[i];
      const b = profiles[j];

      const bSignals = new Set(b.signals.map(normalizeSignal));
      const sharedSignalsList = a.signals.filter((s) => bSignals.has(normalizeSignal(s)));

      const aThemes = themesForProfile(a);
      const bThemes = themesForProfile(b);
      const sharedThemesList = [...aThemes.keys()]
        .filter((id) => bThemes.has(id))
        .map((id) => THEME_DEFS.find((def) => def.id === id)?.label || id);

      pairs.push({
        a: { id: a.id, name: a.name },
        b: { id: b.id, name: b.name },
        sharedSignals: sharedSignalsList,
        sharedThemes: sharedThemesList,
      });
    }
  }
  return pairs.sort(
    (x, y) =>
      y.sharedSignals.length + y.sharedThemes.length - (x.sharedSignals.length + x.sharedThemes.length) ||
      `${x.a.id}-${x.b.id}`.localeCompare(`${y.a.id}-${y.b.id}`),
  );
}
