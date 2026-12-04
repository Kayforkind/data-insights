/**
 * TrendPulse World Macro-Regions & Major Powers.
 *
 * Replaces fragmented single-country boards with 8 high-signal macro-regions
 * (Global, United States, Europe & UK, India & South Asia, East Asia & Pacific,
 * Middle East & Gulf, Americas, Africa). Each regional edition pools multiple
 * Google Trends and Google News country feeds across its region so regional
 * politics, economics, and technology signals surface cleanly instead of cloning
 * global Hacker News.
 *
 * All IDs strictly stay 2–7 ASCII letters with no hyphens to satisfy
 * `knownGeos()` and `trendPerspectiveIdParts()` regex contracts.
 * Legacy country codes (GB, DE, IN, PK, AU, AE, CA, BR, NG, etc.) seamlessly
 * alias to their parent macro-region via `geoById()`.
 */

export interface RegionalNewsFeed {
  hl: string;
  gl: string;
  ceid: string;
}

export interface TrendGeo {
  /** Edition id: 2–7 ASCII letters (`global`, `US`, `EU`, `SASIA`, `APAC`, `MENA`, `AMER`, `AFRICA`). */
  id: string;
  label: string;
  flag: string;
  /** Short regional coverage caption shown in UI and synthesis prompts. */
  regionSummary?: string;
  /** Primary Google Trends `geo` param (empty string = worldwide for Google). */
  googleGeo: string;
  /** Additional country codes pooled into this macro-region's Google Trends signal. */
  extraGoogleGeos?: string[];
  /** Primary Google News RSS `hl` (language) + `gl` (country) + `ceid` composite. */
  newsHl: string;
  newsGl: string;
  newsCeid: string;
  /** Additional country Google News feeds pooled into this macro-region. */
  extraNewsFeeds?: RegionalNewsFeed[];
  /** Wikipedia language edition for pageviews. */
  wikiLang: string;
  /** BCP-47-ish tag for the synthesis prompt. */
  langName: string;
  /** Legacy country board ID used only as a read fallback before the macro-region's first cron compile. */
  legacyFallbackGeo?: string;
}

export const TREND_GEOS: TrendGeo[] = [
  {
    id: "global",
    label: "Global",
    flag: "🌍",
    regionSummary: "Worldwide technology, AI, geopolitics & market signals",
    googleGeo: "",
    extraGoogleGeos: ["GB", "IN"],
    newsHl: "en-US",
    newsGl: "US",
    newsCeid: "US:en",
    extraNewsFeeds: [{ hl: "en-GB", gl: "GB", ceid: "GB:en" }],
    wikiLang: "en",
    langName: "English",
  },
  {
    id: "US",
    label: "United States",
    flag: "🇺🇸",
    regionSummary: "US politics, Washington policy, Silicon Valley & Wall Street",
    googleGeo: "US",
    newsHl: "en-US",
    newsGl: "US",
    newsCeid: "US:en",
    wikiLang: "en",
    langName: "English (US)",
  },
  {
    id: "EU",
    label: "Europe & UK",
    flag: "🇪🇺",
    regionSummary: "UK, Germany, France & EU digital, AI, energy and trade policy",
    googleGeo: "GB",
    extraGoogleGeos: ["DE", "FR"],
    newsHl: "en-GB",
    newsGl: "GB",
    newsCeid: "GB:en",
    extraNewsFeeds: [
      { hl: "de", gl: "DE", ceid: "DE:de" },
      { hl: "fr", gl: "FR", ceid: "FR:fr" },
    ],
    wikiLang: "en",
    langName: "English / German / French (Europe & UK)",
    legacyFallbackGeo: "GB",
  },
  {
    id: "SASIA",
    label: "India & South Asia",
    flag: "🌏",
    regionSummary: "India, Pakistan & South Asian technology, telecom & geopolitics",
    googleGeo: "IN",
    extraGoogleGeos: ["PK"],
    newsHl: "en-IN",
    newsGl: "IN",
    newsCeid: "IN:en",
    extraNewsFeeds: [{ hl: "en-PK", gl: "PK", ceid: "PK:en" }],
    wikiLang: "en",
    langName: "English / Urdu (India & South Asia)",
    legacyFallbackGeo: "IN",
  },
  {
    id: "APAC",
    label: "East Asia & Pacific",
    flag: "🌏",
    regionSummary: "Japan, Singapore, Australia & Indo-Pacific silicon, trade & security",
    googleGeo: "AU",
    extraGoogleGeos: ["SG", "JP"],
    newsHl: "en-AU",
    newsGl: "AU",
    newsCeid: "AU:en",
    extraNewsFeeds: [
      { hl: "en-SG", gl: "SG", ceid: "SG:en" },
      { hl: "ja", gl: "JP", ceid: "JP:ja" },
    ],
    wikiLang: "en",
    langName: "English / Japanese (East Asia & Pacific)",
    legacyFallbackGeo: "AU",
  },
  {
    id: "MENA",
    label: "Middle East & Gulf",
    flag: "🌐",
    regionSummary: "UAE, Saudi Arabia & MENA sovereign AI, energy corridors & diplomacy",
    googleGeo: "AE",
    extraGoogleGeos: ["SA"],
    newsHl: "en",
    newsGl: "AE",
    newsCeid: "AE:en",
    extraNewsFeeds: [{ hl: "ar", gl: "SA", ceid: "SA:ar" }],
    wikiLang: "ar",
    langName: "English / Arabic (Middle East & Gulf)",
    legacyFallbackGeo: "AE",
  },
  {
    id: "AMER",
    label: "Americas",
    flag: "🌎",
    regionSummary: "Canada, Brazil, Mexico & Pan-American trade, fintech & energy",
    googleGeo: "CA",
    extraGoogleGeos: ["BR", "MX"],
    newsHl: "en-CA",
    newsGl: "CA",
    newsCeid: "CA:en",
    extraNewsFeeds: [
      { hl: "pt-BR", gl: "BR", ceid: "BR:pt-419" },
      { hl: "es-419", gl: "MX", ceid: "MX:es-419" },
    ],
    wikiLang: "en",
    langName: "English / Portuguese / Spanish (Americas)",
    legacyFallbackGeo: "CA",
  },
  {
    id: "AFRICA",
    label: "Africa",
    flag: "🌍",
    regionSummary: "Nigeria, South Africa, Kenya & African fintech, infrastructure & policy",
    googleGeo: "NG",
    extraGoogleGeos: ["ZA", "KE"],
    newsHl: "en",
    newsGl: "NG",
    newsCeid: "NG:en",
    extraNewsFeeds: [
      { hl: "en-ZA", gl: "ZA", ceid: "ZA:en" },
      { hl: "en-KE", gl: "KE", ceid: "KE:en" },
    ],
    wikiLang: "en",
    langName: "English (Africa)",
    legacyFallbackGeo: "NG",
  },
];

const LEGACY_ALIASES: Record<string, string> = {
  gb: "EU",
  uk: "EU",
  de: "EU",
  fr: "EU",
  in: "SASIA",
  pk: "SASIA",
  au: "APAC",
  sg: "APAC",
  jp: "APAC",
  ae: "MENA",
  sa: "MENA",
  ca: "AMER",
  br: "AMER",
  mx: "AMER",
  ng: "AFRICA",
  za: "AFRICA",
  ke: "AFRICA",
};

/** Effective geo list: TRENDS_GEOS env (comma-separated ids) → full default set. */
export function effectiveGeos(): TrendGeo[] {
  const raw = process.env.TRENDS_GEOS?.trim();
  if (!raw) return TREND_GEOS;
  const wanted = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => geoById(s)?.id ?? s.toUpperCase());
  const picked = TREND_GEOS.filter((g) => wanted.includes(g.id));
  return picked.length > 0 ? picked : TREND_GEOS;
}

export function geoById(id: string): TrendGeo | undefined {
  const wanted = id.trim().toLowerCase();
  const direct = TREND_GEOS.find((g) => g.id.toLowerCase() === wanted);
  if (direct) return direct;
  const alias = LEGACY_ALIASES[wanted];
  if (alias) return TREND_GEOS.find((g) => g.id === alias);
  return undefined;
}
