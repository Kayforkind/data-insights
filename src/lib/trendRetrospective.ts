import type { TrendBoard, TrendItem } from "./trendPulseStore";

/**
 * The weekly trends retrospective (Obsidian: Trends/00 plan §13).
 *
 * The weekly review has covered stories and voices; this adds the Wire's
 * seven-day story: which trends climbed, which fell away, and which held
 * their ground — written as a short narrative with honest numbers. Pure
 * functions over real board history; every rank mentioned traces to a
 * stored snapshot.
 */

export interface RetrospectiveEntry {
  key: string;
  title: string;
  geo: string;
  /** Best (lowest) rank held during the window. */
  bestRank: number;
  /** Rank on the oldest board in the window vs the newest. */
  firstRank?: number;
  lastRank?: number;
  /** Boards the item appeared on within the window. */
  boardsOn: number;
  /** Total boards in the window for this edition. */
  boardsTotal: number;
  movement: "climber" | "faller" | "persistent" | "new" | "oscillating";
}

export interface EditionRetrospective {
  geo: string;
  entries: RetrospectiveEntry[];
  /** One-sentence summary in the site's voice. */
  narrative: string;
}

const WINDOW_BOARDS = 42; // 7 days × 6 boards/day at the 4h cadence

/** Pure: build one edition's retrospective from newest-first history. */
export function retrospectiveForEdition(
  geo: string,
  boardsNewestFirst: TrendBoard[],
  windowBoards = WINDOW_BOARDS,
): EditionRetrospective {
  const window = boardsNewestFirst.slice(0, windowBoards).filter((b) => Array.isArray(b.items));
  const boardsTotal = window.length;

  if (boardsTotal === 0) {
    return { geo, entries: [], narrative: "No boards were compiled for this edition during the review window." };
  }

  // Track each item's rank trail through the window.
  interface Trail {
    key: string;
    title: string;
    ranks: { rank: number; boardIdx: number }[];
  }
  const trails = new Map<string, Trail>();
  // Walk oldest → newest so firstRank is the oldest board's rank.
  const oldestFirst = [...window].reverse();
  oldestFirst.forEach((board, boardIdx) => {
    for (const item of board.items) {
      let trail = trails.get(item.key);
      if (!trail) {
        trail = { key: item.key, title: item.title, ranks: [] };
        trails.set(item.key, trail);
      }
      trail.ranks.push({ rank: item.rank, boardIdx });
    }
  });

  const entries: RetrospectiveEntry[] = [];
  for (const trail of trails.values()) {
    const first = trail.ranks[0];
    const last = trail.ranks[trail.ranks.length - 1];
    const bestRank = Math.min(...trail.ranks.map((r) => r.rank));
    const boardsOn = new Set(trail.ranks.map((r) => r.boardIdx)).size;
    const net = (first?.rank ?? last.rank) - last.rank; // positive = climbed

    let movement: RetrospectiveEntry["movement"];
    if (boardsOn === 1) {
      movement = "new";
    } else if (net >= 2) {
      movement = "climber";
    } else if (net <= -2) {
      movement = "faller";
    } else if (Math.max(...trail.ranks.map((r) => r.rank)) - bestRank >= 4) {
      // Wide rank spread without net movement = oscillating.
      movement = "oscillating";
    } else {
      movement = "persistent";
    }

    entries.push({
      key: trail.key,
      title: trail.title,
      geo,
      bestRank,
      firstRank: first?.rank,
      lastRank: last.rank,
      boardsOn,
      boardsTotal,
      movement,
    });
  }

  entries.sort((a, b) => a.bestRank - b.bestRank || b.boardsOn - a.boardsOn);

  const climbers = entries.filter((e) => e.movement === "climber");
  const fallers = entries.filter((e) => e.movement === "faller");
  const persistent = entries.filter((e) => e.movement === "persistent");
  const newcomerCount = entries.filter((e) => e.movement === "new").length;

  const parts: string[] = [];
  if (climbers.length > 0) {
    const top = climbers[0];
    parts.push(
      `${top.title} climbed hardest, reaching #${top.bestRank} from #${top.firstRank}`,
    );
  }
  if (persistent.length > 0) {
    const anchor = persistent[0];
    parts.push(
      `${anchor.title} held on the board ${anchor.boardsOn} of ${anchor.boardsTotal} cycles (best #${anchor.bestRank})`,
    );
  }
  if (fallers.length > 0) {
    const dropped = fallers[0];
    parts.push(`${dropped.title} slipped from #${dropped.firstRank} to #${dropped.lastRank}`);
  }
  if (newcomerCount > 0) {
    parts.push(`${newcomerCount} item${newcomerCount === 1 ? "" : "s"} entered fresh`);
  }

  const narrative =
    parts.length > 0
      ? `Across ${boardsTotal} boards this week: ${parts.join("; ")}.`
      : `Across ${boardsTotal} boards this week, no item moved enough to call a trend — a quiet week on the ${geo.toUpperCase()} Wire.`;

  return { geo, entries: entries.slice(0, 10), narrative };
}

/**
 * Store-backed: the retrospective for the weekly review — global edition
 * plus any edition with meaningful history, capped so the section stays
 * readable. Takes boards as input (the caller reads history once).
 */
export function retrospectivesFromHistory(
  historyByGeo: { geo: string; boards: TrendBoard[] }[],
  windowBoards = WINDOW_BOARDS,
): EditionRetrospective[] {
  const out: EditionRetrospective[] = [];
  for (const { geo, boards } of historyByGeo) {
    const retro = retrospectiveForEdition(geo, boards, windowBoards);
    if (retro.entries.length > 0) out.push(retro);
  }
  // Global first, then by how much history the edition has.
  out.sort((a, b) => (a.geo === "global" ? -1 : b.geo === "global" ? 1 : b.entries.length - a.entries.length));
  return out.slice(0, 3);
}

/** A single movement badge style helper for the UI. */
export function movementLabel(m: RetrospectiveEntry["movement"]): string {
  switch (m) {
    case "climber": return "climbed";
    case "faller": return "slipped";
    case "persistent": return "held";
    case "oscillating": return "oscillated";
    case "new": return "arrived";
  }
}
