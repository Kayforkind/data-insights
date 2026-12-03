import { hasDecisiveFounderSignal } from "./relevance";

/**
 * Trend-board hygiene.
 *
 * The board draws candidates from Google Trends, Google News, Wikipedia
 * pageviews, Hacker News, Reddit, YouTube and the hot lists — and Google
 * Trends and Wikipedia answer a different question than "what does a technical
 * founder need to know". So "what the world is moving on" filled up with
 * tennis results, celebrity pages, obituary lookups and Wikipedia housekeeping
 * ("List of …", "Category: …"), none of which is a trend for this audience.
 *
 * The escape hatch matters more than the filter: a story that also carries a
 * decisive founder signal (capital, policy, security, infrastructure, silicon)
 * is kept however it is framed, because "OpenAI IPO" must not be filtered for
 * containing the word "list". Generic pop-culture and sport vocabulary is
 * removed; tech-adjacent coverage of it is not.
 */

/** Categories of vocabulary that are off-topic for a founder brief. */
const OFF_TOPIC: { re: RegExp; label: string }[] = [
  // Sport, where the subject is the contest itself.
  {
    re: /\b(grand slam|wimbledon|us open tennis|premier league|champions league|la ?liga|serie a\b|nba finals|super bowl|world cup|olympics?|cricket|test match|t20|formula 1|f1 grand prix|ufc \d|boxing match|heavyweight)\b/i,
    label: "sport",
  },
  {
    re: /\b(tennis|footballer|goalkeeper|batsman|batter|bowler|wicket|midfielder|striker|quarterback|pitcher|touchdown|home run|hat-trick|clean sheet)\b/i,
    label: "sport",
  },
  // Celebrity and entertainment interest.
  {
    re: /\b(net worth|girlfriend|boyfriend|dating history|pregnant|zodiac|horoscope|box office|red carpet|reality show|episode \d|season \d|album release|concert tour|singer|actress|actor|celebrity|filmography|discography|biographical|tv series|television series|soap opera)\b/i,
    label: "entertainment",
  },
  // Obituary traffic: Wikipedia's pageview feed is mostly this.
  {
    re: /\b(died|dies at|died at \d+|dies aged \d+|death of|obituary|funeral|passed away|age \d+ at death)\b/i,
    label: "obituary",
  },
  // Wikipedia and list-page housekeeping.
  {
    re: /^\s*(list of|category:|template:|portal:|wikipedia:|draft:|talk:)/i,
    label: "encyclopedia housekeeping",
  },
  { re: /\b(disambiguation|wikimedia|wikidata|wiktionary)\b/i, label: "encyclopedia housekeeping" },
  // Shopping and product-advice queries leak in from Google Trends.
  {
    re: /\b(best deals?|coupon code|coupon|promo code|discount code|near me|open now|hours today|amazon prime day)\b/i,
    label: "shopping query",
  },
];

/**
 * The other half of the sport problem: a bare fixture — "Player A vs Player
 * B" — contains no sport vocabulary at all, and Google Trends serves it as a
 * top item on match days. This list is curated from what actually leaked onto
 * the live board, not a general sports database: the sportspeople and clubs
 * whose names reach the top of a mass-search feed. Deliberately short.
 */
const SPORT_ENTITIES =
  /\b(messi|ronaldo|mbapp\w*|haaland|neymar|benzema|vinicius|kane|salah|nadal|djokovic|alcaraz|sinner|swiatek|gauff|zverev|medvedev|osaka|federer|serena williams|kohli|rohit sharma|babar azam|shaheen afridi|dhoni|sachin|maxwell|cummins|lebron|stephen curry|doncic|mahomes|brady|ohtani|judge|verstappen|hamilton|leclerc|norris)\b/i;

/** Verbs that join two sport entities into a fixture. */
const FIXTURE_VERB =
  /\b(vs\.?|v\.?\s|beats|defeats|knocked out|advances to|progresses to|wins the|signs for|transfers to|joins\s+[A-Z])/i;

export interface TrendHygieneResult {
  offTopic: boolean;
  reason: string | null;
}

/**
 * Whether a candidate belongs on a founder-facing trend board. Deterministic;
 * pair it with the reason when logging why a candidate was dropped.
 */
export function trendHygiene(title: string, context?: string): TrendHygieneResult {
  const hay = `${title}\n${context ?? ""}`;
  const label =
    OFF_TOPIC.find((entry) => entry.re.test(hay))?.label ??
    // A fixture: a named sportsperson plus either a fixture verb or a headline
    // short enough that the name is the whole subject.
    (SPORT_ENTITIES.test(hay) && (FIXTURE_VERB.test(hay) || title.trim().split(/\s+/).length <= 5)
      ? "sport"
      : null);
  if (!label) return { offTopic: false, reason: null };
  // A candidate that carries real news keeps its place: the filter removes
  // subjects, not stories that happen to mention them.
  if (hasDecisiveFounderSignal(title, context)) return { offTopic: false, reason: null };
  return { offTopic: true, reason: label };
}

export function isOffTopicTrend(title: string, context?: string): boolean {
  return trendHygiene(title, context).offTopic;
}
