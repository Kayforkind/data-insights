/**
 * TrendPulse geo editions (Obsidian: Trends/00 plan — country switcher).
 *
 * The board ships in country editions. Shared global sources (Hacker News,
 * Reddit, YouTube, our archive) are collected once per cycle; regional
 * sources (Google Trends by geo, Google News by country, Wikipedia in the
 * matching language edition) are collected per edition. Each edition gets
 * its own board, history, and countdown.
 *
 * The default set covers broad regions; `TRENDS_GEOS=US,IN,GB` overrides the
 * list at runtime (admin-friendly, no deploy). `global` is always present as
 * the English world edition.
 */

export interface TrendGeo {
  /** Edition id: ISO-3166 alpha-2, or `global`. */
  id: string;
  label: string;
  flag: string;
  /** Google Trends `geo` param (empty string = worldwide for Google). */
  googleGeo: string;
  /** Google News RSS `hl` (language) + `gl` (country) + `ceid` composite. */
  newsHl: string;
  newsGl: string;
  newsCeid: string;
  /** Wikipedia language edition for pageviews. */
  wikiLang: string;
  /** BCP-47-ish tag for the synthesis prompt. */
  langName: string;
}

export const TREND_GEOS: TrendGeo[] = [
  {
    id: "global", label: "Global", flag: "🌍",
    googleGeo: "", newsHl: "en-US", newsGl: "US", newsCeid: "US:en", wikiLang: "en",
    langName: "English",
  },
  {
    id: "US", label: "United States", flag: "🇺🇸",
    googleGeo: "US", newsHl: "en-US", newsGl: "US", newsCeid: "US:en", wikiLang: "en",
    langName: "English",
  },
  {
    id: "IN", label: "India", flag: "🇮🇳",
    googleGeo: "IN", newsHl: "en-IN", newsGl: "IN", newsCeid: "IN:en", wikiLang: "en",
    langName: "English (India)",
  },
  {
    id: "GB", label: "United Kingdom", flag: "🇬🇧",
    googleGeo: "GB", newsGl: "GB", newsHl: "en-GB", newsCeid: "GB:en", wikiLang: "en",
    langName: "English (UK)",
  },
  {
    id: "PK", label: "Pakistan", flag: "🇵🇰",
    googleGeo: "PK", newsHl: "ur", newsGl: "PK", newsCeid: "PK:ur", wikiLang: "ur",
    langName: "Urdu",
  },
  {
    id: "AE", label: "UAE", flag: "🇦🇪",
    googleGeo: "AE", newsHl: "en", newsGl: "AE",    newsCeid: "AE:en", wikiLang: "ar",
    langName: "Arabic/English",
  },
  {
    id: "DE", label: "Germany", flag: "🇩🇪",
    googleGeo: "DE", newsHl: "de", newsGl: "DE", newsCeid: "DE:de", wikiLang: "de",
    langName: "German",
  },
  {
    id: "NG", label: "Nigeria", flag: "🇳🇬",
    googleGeo: "NG", newsHl: "en", newsGl: "NG", newsCeid: "NG:en", wikiLang: "en",
    langName: "English (Nigeria)",
  },
  {
    id: "BR", label: "Brazil", flag: "🇧🇷",
    googleGeo: "BR", newsHl: "pt-BR", newsGl: "BR", newsCeid: "BR:pt-419", wikiLang: "pt",
    langName: "Portuguese (Brazil)",
  },
  {
    id: "CA", label: "Canada", flag: "🇨🇦",
    googleGeo: "CA", newsHl: "en-CA", newsGl: "CA", newsCeid: "CA:en", wikiLang: "en",
    langName: "English (Canada)",
  },
  {
    id: "AU", label: "Australia", flag: "🇦🇺",
    googleGeo: "AU", newsHl: "en-AU", newsGl: "AU", newsCeid: "AU:en", wikiLang: "en",
    langName: "English (Australia)",
  },
];

/** Effective geo list: TRENDS_GEOS env (comma-separated ids) → full default set. */
export function effectiveGeos(): TrendGeo[] {
  const raw = process.env.TRENDS_GEOS?.trim();
  if (!raw) return TREND_GEOS;
  const wanted = raw.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean);
  const picked = TREND_GEOS.filter((g) => wanted.includes(g.id));
  return picked.length > 0 ? picked : TREND_GEOS;
}

export function geoById(id: string): TrendGeo | undefined {
  const wanted = id.toLowerCase();
  return TREND_GEOS.find((g) => g.id.toLowerCase() === wanted);
}
