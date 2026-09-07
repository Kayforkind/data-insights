import type { InspiredIdea, LearningForecast } from "./types";
import { samAltmanWing } from "./wings/sam-altman";

/**
 * The Hall of Fame wing schema.
 *
 * A "wing" is the editorial layer that sits above the automatic research
 * pipeline: hand-curated, sourced objects (induction citation, life room,
 * claims wall, work rooms, mind, ledger, archive grade) written once per
 * inductee and maintained like a museum collection. The live research data
 * (findings, dossier, ideas, market checks) flows in underneath so the wing
 * stays connected to the current record without being regenerated.
 *
 * House rules encoded in the types themselves:
 * - Every life object carries a source and URL; unverifiable items do not
 *   belong in the room at all.
 * - Claims carry both evidence and the best counter, with an explicit status.
 * - Films carry an honest study state — "metadata only" is a permitted label,
 *   a fake "watched" claim is not.
 */

/** The plaque and citation that open a wing. */
export interface Induction {
  /** One spoken-aloud sentence: why this person is in the hall. */
  citation: string;
  /** Why the engine found them (archive presence, not popularity flattery). */
  foundBecause: string;
  /** What they are inducted for — a credit that can survive the evidence vault. */
  inductedFor: string;
  /** The career-level pattern this person repeats. */
  repeatingMove: string;
  /** The live question the wing cannot close. */
  unresolvedQuestion: string;
  /** The first object to open. */
  filmFirst: string;
  /** The public claim the visitor should track after leaving. */
  claimToTrack: string;
  /** The lesson that generalizes. */
  lessonThatTravels: string;
  /** The lesson that only works under conditions this person had. */
  lessonThatDoesNot: string;
}

export interface WingPlaque {
  era: string;
  role: string;
  /** The live tension shown as a chip on the plaque. */
  tension: string;
  disclaimer: string;
}

/** The hero object at the top of the wing — one thing that earns the induction. */
export interface HeroObject {
  title: string;
  why: string;
  watchFor: string;
  /** Honest study state: what the hall actually did with this object. */
  studyState: "metadata only" | "excerpted" | "studied";
  url: string;
}

/** One sourced item in the human cabinet of the Life room. */
export interface LifeObject {
  label: string;
  text: string;
  source: string;
  url: string;
}

/** A taste object: character evidence, not a Pinterest board. */
export interface TasteObject {
  thing: string;
  where: string;
  suggests: string;
  doesNotProve: string;
}

/** A captioned image on the portrait wall, with license state. */
export interface WingImage {
  src: string;
  caption: string;
  year: string;
  source: string;
  url?: string;
}

export interface LifeRoom {
  intro: string;
  cabinet: LifeObject[];
  tasteObjects: TasteObject[];
  images: WingImage[];
  houseRules: string;
}

export type ClaimStatus = "accepted" | "contested" | "emerging" | "overstated";

/** One credit on the claims wall — with the best counter attached. */
export interface ClaimCard {
  claim: string;
  who: string;
  evidence: string;
  counter: string;
  status: ClaimStatus;
}

/** One artifact inside a work room: a labelled object, not a decoration. */
export interface WorkArtifact {
  title: string;
  kind: "product" | "film" | "memo" | "photo" | "headline" | "document";
  caption: string;
  url?: string;
  studyState?: "metadata only" | "excerpted" | "studied";
}

export interface WorkRoom {
  id: string;
  role: string;
  org: string;
  era: string;
  story: string;
  artifacts: WorkArtifact[];
  /** The extracted pattern from this era. */
  pattern: string;
  /** The test of judgment this era posed. */
  judgmentTest: string;
}

/** The side vault under the work gallery. */
export interface WorkVault {
  timeline: { year: string; event: string }[];
  built: {
    founded: string[];
    led: string[];
    funded: string[];
    convened: string[];
  };
  tested: string[];
  unresolved: string[];
}

export interface WingQuote {
  text: string;
  venue: string;
  date: string;
  /** Whether the person repeated or later softened this line. */
  note?: string;
  url?: string;
}

/** A contradiction case, written as an exhibit with both sides visible. */
export interface ContradictionExhibit {
  title: string;
  sideA: string;
  sideB: string;
  state: string;
}

/** A lesson written as a conditional: copy this when X, not when Y. */
export interface ConditionalLesson {
  copyWhen: string;
  doNotCopyWhen: string;
}

export interface MindRoom {
  beliefs: { belief: string; tiedTo: string }[];
  quotes: WingQuote[];
  contradictions: ContradictionExhibit[];
  lessons: ConditionalLesson[];
}

export type LedgerStatus = "supported" | "emerging" | "open" | "mixed" | "missed" | "too vague";

/** A claim the leader made about the future, scored where possible. */
export interface LedgerEntry {
  claim: string;
  date: string;
  /** What would count as a hit. */
  hit: string;
  status: LedgerStatus;
  url?: string;
}

export interface LedgerRoom {
  theirClaims: LedgerEntry[];
  /** Bronze strip: counts across all scorable claims, vagueness included. */
  bronzeStrip: string;
}

export interface WingArchive {
  /** The one-line grade visible from the plaque. */
  grade: string;
  gaps: string[];
}

/** The five-object gift tray at the exit. */
export interface TakeWithYou {
  pattern: string;
  film: string;
  claimToTrack: string;
  ideaToTest: string;
  openQuestion: string;
}

/** A studio exhibit: an idea worth exploring, translated from a pattern. */
export interface StudioIdea {
  name: string;
  /** The specific problem it removes. */
  problem: string;
  /** What the product actually does. */
  build: string;
  /** Which documented artifact of the person triggered it. */
  trigger: string;
  audience: string;
  format: string;
  distribution: string;
  risks: string;
}

/** The studio room of a wing — ideas worth exploring, with live market checks. */
export interface WingStudio {
  intro: string;
  ideas: StudioIdea[];
}

/** A complete hall-of-fame wing for one inductee. */
export interface LeaderWing {
  slug: string;
  wingNumber: number;
  induction: Induction;
  plaque: WingPlaque;
  heroObject: HeroObject;
  life: LifeRoom;
  claims: ClaimCard[];
  workRooms: WorkRoom[];
  vault: WorkVault;
  mind: MindRoom;
  ledger: LedgerRoom;
  /** Optional curated studio; the automatic engine's ideas appear alongside. */
  studio?: WingStudio;
  archive: WingArchive;
  takeWithYou: TakeWithYou;
}

const REGISTRY: Record<string, LeaderWing> = {};

// Registered wings — one complete inductee per entry.
registerWing(samAltmanWing);

/** Register a wing so the leader page can resolve it by slug. */
export function registerWing(wing: LeaderWing): void {
  REGISTRY[wing.slug] = wing;
}

/** The curated wing for a slug, if one exists. */
export function getWing(slug: string): LeaderWing | null {
  return REGISTRY[slug] ?? null;
}

/** How many wings the hall currently holds. */
export function wingCount(): number {
  return Object.keys(REGISTRY).length;
}

export type { InspiredIdea, LearningForecast };
