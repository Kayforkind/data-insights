import { readDoc, writeDoc } from "./storage";

/**
 * Live-configurable Google AdSense settings stored in KV (`adsense-config.json`),
 * with fallback to `NEXT_PUBLIC_ADSENSE_CLIENT_ID` so the operator can either
 * configure `ca-pub-...` from `/admin` (zero redeploy) or via env var.
 */

const ADSENSE_DOC = "adsense-config.json";

export interface AdSenseSlots {
  leaderboard: string;
  inFeed: string;
  articleFooter: string;
}

export interface AdSenseConfig {
  enabled: boolean;
  /** Normalized publisher ID ("ca-pub-XXXXXXXXXXXXXXXX") or empty string. */
  clientId: string;
  /** Whether Google Auto Ads are allowed once the script tag loads. */
  autoAds: boolean;
  /** Optional explicit display unit slot IDs for editorial placements. */
  slots: AdSenseSlots;
  updatedAt: number;
}

const DEFAULT_CONFIG: AdSenseConfig = {
  enabled: false,
  clientId: "",
  autoAds: true,
  slots: {
    leaderboard: "",
    inFeed: "",
    articleFooter: "",
  },
  updatedAt: 0,
};

/**
 * Validate and normalize an AdSense publisher ID.
 * - Accepts "" (clears the ID).
 * - Accepts "ca-pub-1234567890123456" or "pub-1234567890123456" (10–20 digits)
 *   and normalizes to "ca-pub-...".
 * - Returns null on invalid non-empty strings.
 */
export function normalizeAdSenseClientId(raw: unknown): string | null {
  if (raw === undefined || raw === null) return "";
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "") return "";
  const match = /^(?:ca-)?(pub-\d{10,20})$/.exec(trimmed);
  if (!match) return null;
  return `ca-${match[1]}`;
}

/** Validate an optional numeric Google AdSense ad-unit slot ID (5–20 digits). */
export function normalizeSlotId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  return /^\d{5,20}$/.test(trimmed) ? trimmed : "";
}

function envFallbackClientId(): string {
  const fromEnv = normalizeAdSenseClientId(process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID ?? "");
  return fromEnv ?? "";
}

export async function readAdSenseConfig(): Promise<AdSenseConfig> {
  const stored = await readDoc<Partial<AdSenseConfig>>(ADSENSE_DOC, { fresh: false }).catch(
    () => null,
  );
  const envClient = envFallbackClientId();
  const storedClient = normalizeAdSenseClientId(stored?.clientId ?? "") ?? "";
  const clientId = storedClient || envClient;
  const enabled =
    typeof stored?.enabled === "boolean"
      ? stored.enabled && Boolean(clientId)
      : Boolean(envClient);

  return {
    enabled,
    clientId,
    autoAds: stored?.autoAds !== false,
    slots: {
      leaderboard: normalizeSlotId(stored?.slots?.leaderboard),
      inFeed: normalizeSlotId(stored?.slots?.inFeed),
      articleFooter: normalizeSlotId(stored?.slots?.articleFooter),
    },
    updatedAt: typeof stored?.updatedAt === "number" ? stored.updatedAt : 0,
  };
}

export async function writeAdSenseConfig(input: {
  enabled?: boolean;
  clientId?: unknown;
  autoAds?: boolean;
  slots?: Partial<AdSenseSlots>;
}): Promise<AdSenseConfig> {
  const current = await readAdSenseConfig();
  const nextClient =
    input.clientId !== undefined
      ? normalizeAdSenseClientId(input.clientId)
      : current.clientId;
  if (nextClient === null) {
    throw new Error("Invalid Google AdSense Publisher ID. Expected format: ca-pub-XXXXXXXXXXXXXXXX");
  }

  const next: AdSenseConfig = {
    enabled: Boolean(input.enabled ?? current.enabled) && Boolean(nextClient),
    clientId: nextClient,
    autoAds: input.autoAds !== undefined ? Boolean(input.autoAds) : current.autoAds,
    slots: {
      leaderboard:
        input.slots?.leaderboard !== undefined
          ? normalizeSlotId(input.slots.leaderboard)
          : current.slots.leaderboard,
      inFeed:
        input.slots?.inFeed !== undefined
          ? normalizeSlotId(input.slots.inFeed)
          : current.slots.inFeed,
      articleFooter:
        input.slots?.articleFooter !== undefined
          ? normalizeSlotId(input.slots.articleFooter)
          : current.slots.articleFooter,
    },
    updatedAt: Date.now(),
  };

  await writeDoc(ADSENSE_DOC, next);
  return next;
}

/**
 * Official IAB `ads.txt` record for Google AdSense (`f08c47fec0942fa0` is
 * Google's published TAG Certification Authority ID).
 */
export function formatAdsTxt(config: Pick<AdSenseConfig, "clientId">): string {
  const normalized = normalizeAdSenseClientId(config.clientId);
  if (normalized) {
    const pubId = normalized.replace(/^ca-/, "");
    return `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
  }
  return "# Navigators Insights ads.txt — configure your Google AdSense Publisher ID (ca-pub-...) in /admin\n";
}

export const EMPTY_ADSENSE_CONFIG: AdSenseConfig = DEFAULT_CONFIG;
