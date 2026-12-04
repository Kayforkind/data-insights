import { readDoc, updateDoc } from "./storage";

/**
 * Privacy-safe, first-party site traffic and 60-second gate funnel telemetry.
 *
 * Stored in `site-analytics.json` (KV on Cloudflare Workers, local JSON in dev)
 * and bounded to the newest 30 UTC calendar days so the document stays tiny
 * (<40 KB). Zero PII and zero IP addresses are ever stored — only aggregate
 * daily counts by canonical room, 2-letter CF-IPCountry code, device class,
 * external referrer hostname, and registration gate funnel steps.
 */

const ANALYTICS_DOC = "site-analytics.json";
const MAX_DAYS = 30;
const MAX_COUNTRIES_PER_DAY = 40;
const MAX_REFERRERS_PER_DAY = 30;

export type AnalyticsEventType =
  | "pageview"
  | "gate_voluntary"
  | "gate_required"
  | "gate_converted";

export interface DailySiteAnalytics {
  date: string; // YYYY-MM-DD (UTC)
  views: number;
  uniqueVisitors: number;
  byRoom: Record<string, number>;
  byCountry: Record<string, number>;
  byDevice: { desktop: number; mobile: number };
  byReferrer: Record<string, number>;
  gateShownVoluntary: number;
  gateShownRequired: number;
  gateConverted: number;
}

interface AnalyticsStore {
  days: Record<string, DailySiteAnalytics>;
  updatedAt: number;
}

export interface AnalyticsWindowSummary {
  views: number;
  uniqueVisitors: number;
  topRooms: { room: string; views: number; pct: number }[];
  topCountries: { country: string; views: number; pct: number }[];
  deviceSplit: { desktop: number; mobile: number; desktopPct: number; mobilePct: number };
  topReferrers: { host: string; views: number; pct: number }[];
  gateFunnel: {
    voluntary: number;
    required: number;
    totalOpens: number;
    converted: number;
    conversionPct: number;
  };
}

export interface SiteAnalyticsSummary {
  todayDate: string;
  updatedAt: number;
  trackedDays: number;
  today: AnalyticsWindowSummary;
  last7d: AnalyticsWindowSummary;
  last30d: AnalyticsWindowSummary;
  dailySeries: { date: string; views: number; uniqueVisitors: number; conversions: number }[];
}

export interface EdgeTrafficRow {
  path: string;
  views7d: number;
  views24h?: number;
  note?: string;
}

/**
 * Authoritative bot-filtered Cloudflare Edge HTTP Adaptive Logs benchmark
 * captured on Dec 3, 2026 (real desktop/mobile browsers; search & AI crawlers
 * excluded). Displayed separately from live KV telemetry so provenance stays
 * 100% honest.
 */
export const EDGE_TRAFFIC_BASELINE = {
  capturedAt: "2026-12-03 UTC",
  source: "Cloudflare Edge HTTP Adaptive Logs (real browsers, bots excluded)",
  insights24hTotal: 4_405,
  insightsRooms: [
    { path: "/trends (+ /trends/[key])", views7d: 1_125, views24h: 732, note: "#1 destination (597 7d landings)" },
    { path: "/search", views7d: 598, views24h: 485, note: "High-intent search queries" },
    { path: "/", views7d: 530, views24h: 357, note: "122 7d landing visits" },
    { path: "/report", views7d: 407, views24h: 298, note: "Daily executive briefing" },
    { path: "/launch", views7d: 406, views24h: 299, note: "Founder product feed" },
    { path: "/weekly", views7d: 400, views24h: 309, note: "Weekly synthesis" },
    { path: "/ideas", views7d: 397, views24h: 279, note: "Startup Idea Engine" },
    { path: "/atrium", views7d: 386, note: "Section desk hub" },
    { path: "/history", views7d: 384, note: "Archive timeline" },
    { path: "/command-center", views7d: 381, note: "Pipeline telemetry" },
    { path: "/topics/*", views7d: 185, note: "Topic verticals" },
    { path: "/story/*", views7d: 96, note: "Deep causal story briefs" },
  ] as readonly EdgeTrafficRow[],
  mainSite7d: [
    { path: "navigatorslab.com/", views7d: 395, note: "373 visits" },
    { path: "navigatorslab.com/tools/detail.html", views7d: 273, note: "245 visits" },
    { path: "navigatorslab.com/apps/[slug]", views7d: 262, note: "205 visits" },
    { path: "navigatorslab.com/reimagine/", views7d: 35, note: "HTML redesign playground" },
    { path: "navigatorslab.com/pdf-studio/", views7d: 18, note: "Local PDF workspace" },
    { path: "navigatorslab.com/tools/", views7d: 15, note: "24 local browser tools" },
  ] as readonly EdgeTrafficRow[],
} as const;

let queue: Promise<unknown> = Promise.resolve();

function utcDateKey(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function emptyDay(date: string): DailySiteAnalytics {
  return {
    date,
    views: 0,
    uniqueVisitors: 0,
    byRoom: {},
    byCountry: {},
    byDevice: { desktop: 0, mobile: 0 },
    byReferrer: {},
    gateShownVoluntary: 0,
    gateShownRequired: 0,
    gateConverted: 0,
  };
}

/**
 * Bucket a pathname into a canonical public room, or return `null` for
 * operator/internal routes that must never inflate audience analytics.
 */
export function classifyAnalyticsRoom(pathname: string): string | null {
  const clean = (pathname || "/").split("?")[0].split("#")[0].trim().toLowerCase() || "/";
  if (
    clean === "/admin" ||
    clean.startsWith("/admin/") ||
    clean === "/manager" ||
    clean.startsWith("/manager/") ||
    clean === "/api" ||
    clean.startsWith("/api/") ||
    clean.startsWith("/_next/")
  ) {
    return null;
  }
  if (clean === "/") return "/";
  if (clean === "/trends") return "/trends";
  if (clean.startsWith("/trends/")) return "/trends/[key]";
  if (clean === "/ideas" || clean.startsWith("/ideas/")) return "/ideas";
  if (clean === "/launch" || clean.startsWith("/launch/")) return "/launch";
  if (clean === "/report" || clean.startsWith("/report/")) return "/report";
  if (clean === "/weekly" || clean.startsWith("/weekly/")) return "/weekly";
  if (clean === "/search" || clean.startsWith("/search/")) return "/search";
  if (clean.startsWith("/story/")) return "/story/[id]";
  if (clean.startsWith("/topics/")) return "/topics/[topic]";
  if (clean === "/atrium" || clean.startsWith("/atrium/")) return "/atrium";
  if (clean === "/command-center" || clean.startsWith("/command-center/")) return "/command-center";
  if (clean === "/history" || clean.startsWith("/history/")) return "/history";
  return "/other";
}

/** Extract a clean external referrer hostname or `"direct"`. */
export function sanitizeReferrerHost(raw: unknown, ownHost = "insights.navigatorslab.com"): string {
  if (typeof raw !== "string") return "direct";
  const trimmed = raw.trim();
  if (!trimmed) return "direct";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "direct";
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "").slice(0, 80);
    const normalizedOwn = ownHost.toLowerCase().replace(/^www\./, "");
    if (!host || host === normalizedOwn || host === "insights.navigatorslab.com" || host === "localhost" || host === "127.0.0.1") {
      return "direct";
    }
    return host;
  } catch {
    return "direct";
  }
}

function normalizeCountry(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === "XX" || code === "T1") return null;
  return code;
}

function bumpCappedMap(map: Record<string, number>, key: string, maxKeys: number): void {
  if (Object.prototype.hasOwnProperty.call(map, key)) {
    map[key] = (map[key] ?? 0) + 1;
    return;
  }
  if (Object.keys(map).length < maxKeys) {
    map[key] = 1;
    return;
  }
  // Merge long-tail overflow into "OTHER" so maps remain strictly bounded.
  map.OTHER = (map.OTHER ?? 0) + 1;
}

/** Record one privacy-safe telemetry event into `site-analytics.json`. */
export async function recordAnalyticsEvent(
  input: {
    type: AnalyticsEventType;
    path?: string;
    newDailyVisitor?: boolean;
    country?: string | null;
    device?: "desktop" | "mobile";
    referrer?: string;
  },
  now = Date.now(),
): Promise<boolean> {
  const room = input.type === "pageview" ? classifyAnalyticsRoom(input.path ?? "/") : null;
  if (input.type === "pageview" && room === null) return false;

  const date = utcDateKey(now);
  const country = normalizeCountry(input.country);
  const device: "desktop" | "mobile" = input.device === "mobile" ? "mobile" : "desktop";
  const referrer = sanitizeReferrerHost(input.referrer);

  const run = queue.then(async () => {
    await updateDoc<AnalyticsStore>(
      ANALYTICS_DOC,
      { days: {}, updatedAt: 0 },
      (store) => {
        if (!store.days || typeof store.days !== "object") store.days = {};
        const day = store.days[date] ?? emptyDay(date);
        if (!day.byRoom) day.byRoom = {};
        if (!day.byCountry) day.byCountry = {};
        if (!day.byDevice) day.byDevice = { desktop: 0, mobile: 0 };
        if (!day.byReferrer) day.byReferrer = {};

        if (input.type === "pageview" && room) {
          day.views += 1;
          if (input.newDailyVisitor) day.uniqueVisitors += 1;
          day.byRoom[room] = (day.byRoom[room] ?? 0) + 1;
          if (country) bumpCappedMap(day.byCountry, country, MAX_COUNTRIES_PER_DAY);
          day.byDevice[device] = (day.byDevice[device] ?? 0) + 1;
          bumpCappedMap(day.byReferrer, referrer, MAX_REFERRERS_PER_DAY);
        } else if (input.type === "gate_voluntary") {
          day.gateShownVoluntary += 1;
        } else if (input.type === "gate_required") {
          day.gateShownRequired += 1;
        } else if (input.type === "gate_converted") {
          day.gateConverted += 1;
        }

        store.days[date] = day;

        // Prune days beyond the newest MAX_DAYS UTC dates.
        const sortedDates = Object.keys(store.days).sort().reverse();
        if (sortedDates.length > MAX_DAYS) {
          const keep = new Set(sortedDates.slice(0, MAX_DAYS));
          for (const k of Object.keys(store.days)) {
            if (!keep.has(k)) delete store.days[k];
          }
        }
        store.updatedAt = now;
        return store;
      },
    );
    return true;
  });

  queue = run.catch(() => false);
  return run;
}

function aggregateDays(days: DailySiteAnalytics[]): AnalyticsWindowSummary {
  let views = 0;
  let uniqueVisitors = 0;
  let desktop = 0;
  let mobile = 0;
  let voluntary = 0;
  let required = 0;
  let converted = 0;
  const rooms: Record<string, number> = {};
  const countries: Record<string, number> = {};
  const referrers: Record<string, number> = {};

  for (const d of days) {
    views += d.views || 0;
    uniqueVisitors += d.uniqueVisitors || 0;
    desktop += d.byDevice?.desktop || 0;
    mobile += d.byDevice?.mobile || 0;
    voluntary += d.gateShownVoluntary || 0;
    required += d.gateShownRequired || 0;
    converted += d.gateConverted || 0;
    for (const [k, v] of Object.entries(d.byRoom ?? {})) rooms[k] = (rooms[k] ?? 0) + v;
    for (const [k, v] of Object.entries(d.byCountry ?? {})) countries[k] = (countries[k] ?? 0) + v;
    for (const [k, v] of Object.entries(d.byReferrer ?? {})) referrers[k] = (referrers[k] ?? 0) + v;
  }

  const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);
  const totalDevices = desktop + mobile;
  const totalCountries = Object.values(countries).reduce((s, n) => s + n, 0);
  const totalReferrers = Object.values(referrers).reduce((s, n) => s + n, 0);
  const totalOpens = voluntary + required;

  return {
    views,
    uniqueVisitors,
    topRooms: Object.entries(rooms)
      .sort((a, b) => b[1] - a[1])
      .map(([room, v]) => ({ room, views: v, pct: pct(v, views) })),
    topCountries: Object.entries(countries)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([country, v]) => ({ country, views: v, pct: pct(v, totalCountries) })),
    deviceSplit: {
      desktop,
      mobile,
      desktopPct: pct(desktop, totalDevices),
      mobilePct: pct(mobile, totalDevices),
    },
    topReferrers: Object.entries(referrers)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([host, v]) => ({ host, views: v, pct: pct(v, totalReferrers) })),
    gateFunnel: {
      voluntary,
      required,
      totalOpens,
      converted,
      conversionPct: pct(converted, totalOpens),
    },
  };
}

/** Read and summarize first-party analytics across Today, 7-Day, and 30-Day windows. */
export async function summarizeSiteAnalytics(now = Date.now()): Promise<SiteAnalyticsSummary> {
  const store = (await readDoc<AnalyticsStore>(ANALYTICS_DOC, { fresh: true })) ?? {
    days: {},
    updatedAt: 0,
  };
  const daysMap = store.days && typeof store.days === "object" ? store.days : {};
  const todayDate = utcDateKey(now);

  const windowDates = (count: number): string[] => {
    const out: string[] = [];
    for (let i = count - 1; i >= 0; i--) {
      out.push(utcDateKey(now - i * 86_400_000));
    }
    return out;
  };

  const dates7 = windowDates(7);
  const dates30 = windowDates(30);

  const pick = (dates: string[]) =>
    dates.map((d) => daysMap[d]).filter((entry): entry is DailySiteAnalytics => Boolean(entry));

  const dailySeries = dates7.map((date) => {
    const d = daysMap[date];
    return {
      date,
      views: d?.views ?? 0,
      uniqueVisitors: d?.uniqueVisitors ?? 0,
      conversions: d?.gateConverted ?? 0,
    };
  });

  return {
    todayDate,
    updatedAt: store.updatedAt || 0,
    trackedDays: Object.keys(daysMap).length,
    today: aggregateDays(pick([todayDate])),
    last7d: aggregateDays(pick(dates7)),
    last30d: aggregateDays(pick(dates30)),
    dailySeries,
  };
}
