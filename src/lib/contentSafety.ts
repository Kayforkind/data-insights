/**
 * Strict multi-layer content safety & anti-adult / NSFW gate.
 *
 * Protects community submissions (/launch posts, comments, story comments)
 * and public SEO surfaces (sitemap, RSS) against pornographic, adult/NSFW,
 * escort, cam, non-consensual nudify, CSAM, severe hate/slur, and casino/pharma
 * link spam — while preserving legitimate technical, security, medical, and
 * geographic terms (Scunthorpe-safe).
 */

export type ContentSafetyResult = { ok: true } | { ok: false; reason: string };

/** Adult / NSFW / cam / dating top-level domains blocked unconditionally. */
const BLOCKED_TLDS = new Set([
  "xxx",
  "porn",
  "sex",
  "adult",
  "sexy",
  "cam",
  "webcam",
  "strip",
  "dating",
  "singles",
]);

/** Known adult, porn, cam, escort, nudify, and NSFW hosting domains. */
const BLOCKED_DOMAINS = new Set([
  "pornhub.com",
  "xvideos.com",
  "xnxx.com",
  "xhamster.com",
  "redtube.com",
  "youporn.com",
  "spankbang.com",
  "eporner.com",
  "beeg.com",
  "brazzers.com",
  "naughtyamerica.com",
  "bangbros.com",
  "realitykings.com",
  "onlyfans.com",
  "fansly.com",
  "manyvids.com",
  "chaturbate.com",
  "stripchat.com",
  "bongacams.com",
  "livejasmin.com",
  "cam4.com",
  "myfreecams.com",
  "erome.com",
  "redgifs.com",
  "rule34.xxx",
  "rule34.paheal.net",
  "nhentai.net",
  "hanime.tv",
  "gelbooru.com",
  "danbooru.donmai.us",
  "e621.net",
  "fetlife.com",
  "literotica.com",
  "adultfriendfinder.com",
  "ashleymadison.com",
  "eros.com",
  "tryst.link",
  "skipthegames.com",
  "backpage.com",
  "nudify.online",
  "undress.app",
  "undress.love",
  "porntrex.com",
  "txxx.com",
  "hqporner.com",
  "tube8.com",
  "motherless.com",
  "thisvid.com",
  "camsoda.com",
  "flirt4free.com",
  "imlive.com",
  "jerkmate.com",
]);

/** Explicit URL path/query segments that indicate adult or porn pages. */
const BLOCKED_URL_PATH_RE =
  /(?:^|[/?&=_-])(porn|porno|pornography|xxx|nsfw|hentai|nudes?|escorts?|onlyfans|fansly|chaturbate|stripchat|camgirls?|nudify|undress-?ai|rule34|bdsm|erotica|adult-?videos?|sex-?tapes?)(?:$|[/?&=._-])/i;

/**
 * Word-boundary adult/NSFW/CSAM/casino-spam patterns (Scunthorpe-safe).
 * Short ambiguous strings require explicit word boundaries or phrases so
 * technical/geographic words ("penetration testing", "Scunthorpe", "Essex",
 * "cockpit", "cumulative", "analytics", "document", "scrape") pass cleanly.
 */
const EXPLICIT_TEXT_RE =
  /\b(porn\w*|xxx|nsfw|18\+\s*(?:only|content|site|videos?)|onlyfans|fansly|manyvids|chaturbate|stripchat|bongacams|livejasmin|myfreecams|hentai\w*|ecchi|rule34|erotica|erotic\s+(?:stories|videos?|chat|massage|models?)|bdsm|blowjob\w*|handjob\w*|footjob\w*|deepthroat\w*|cumshot\w*|creampie\w*|gangbang\w*|bukkake|masturbat\w*|dildo\w*|fleshlight|vibrator\s+(?:sex|adult)|(?:naked|nude|exotic|club|cam)\s+stripper\w*|strip\s+club\w*|brothel\w*|prostitut\w*|escort\s+service\w*|call\s+girl\w*|camgirl\w*|camboy\w*|livecam\s+sex|sex\s+tape\w*|sex\s+video\w*|sex\s+cam\w*|sex\s+chat|sex\s+doll\w*|adult\s+video\w*|adult\s+site\w*|adult\s+content|anal\s+sex|oral\s+sex|dick\s+pic\w*|boobs|tits|pussy|cunt|milf|dilf|nude\s+(?:pics?|photos?|videos?|models?|girls?|selfies?|leaks?)|send\s+nudes|leaked\s+nudes|nudes|nudity|upskirt\w*|voyeur\w*|nudify\w*|undress\s+ai|deepfake\s+nude\w*|ai\s+girlfriend\s+nsfw|nsfw\s+ai|csam|child\s+porn\w*|child\s+sexual|jailbait|lolita|slot\s+gacor|online\s+casino|buy\s+viagra|buy\s+cialis)\b/i;

/** Multilingual explicit adult roots (matches TREND_BLOCKLIST + expanded coverage). */
const MULTILINGUAL_ADULT_ROOTS = [
  "سکس",
  "سیکسی",
  "فحش",
  "جنسی",
  "سيكس",
  "av女優",
  "成人動画",
  "風俗",
  "アダルト",
  "無修正",
  "エロ動画",
  "putaria",
  "sexvideo",
  "sexshop",
  "pornovideo",
  "pornografia",
  "pornographie",
];

/** Severe hate/harassment terms blocked unconditionally across all user input. */
const SEVERE_ABUSE_RE =
  /\b(nigger\w*|nigga\w*|faggot\w*|kike\w*|spic\w*|chink\w*|wetback\w*|kill\s+yourself|heil\s+hitler|white\s+power)\b/i;

/** Normalize unicode, strip zero-width obfuscators, and fold basic leetspeak. */
export function normalizeForSafety(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, "")
    .toLowerCase();
}

/**
 * Collapse obfuscations like `p.o.r.n`, `p-o-r-n`, `n s f w`, `p0rn`, `s3x`
 * into a secondary scan form without distorting normal words.
 */
function deobfuscate(raw: string): string {
  const base = normalizeForSafety(raw);
  // Collapse spaced/punctuated single-character sequences (3+ chars), e.g. "p.o.r.n" -> "porn"
  const unspaced = base.replace(
    /(?<![a-z0-9])([a-z0-9])(?:[\s._*|-]+([a-z0-9])){2,}(?![a-z0-9])/g,
    (match) => match.replace(/[\s._*|-]+/g, ""),
  );
  // Fold leetspeak digits/symbols ONLY inside tokens containing letters
  return unspaced.replace(/\b(?=[a-z0-9@$!]*[a-z])[a-z0-9@$!]+\b/g, (token) =>
    token
      .replace(/0/g, "o")
      .replace(/1/g, "i")
      .replace(/3/g, "e")
      .replace(/4/g, "a")
      .replace(/5/g, "s")
      .replace(/7/g, "t")
      .replace(/@/g, "a")
      .replace(/\$/g, "s")
      .replace(/!/g, "i"),
  );
}

/** Check hostname, TLD, and path of a submitted URL for adult/NSFW sites. */
export function checkUrlSafety(rawUrl: string): ContentSafetyResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true };

  let parsed: URL;
  try {
    parsed = new URL(
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`,
    );
  } catch {
    return { ok: true }; // URL format validation handles malformed URLs separately
  }

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  const parts = host.split(".");
  const tld = parts[parts.length - 1] ?? "";
  if (BLOCKED_TLDS.has(tld)) {
    return { ok: false, reason: "adult or restricted domain TLD" };
  }

  for (const blocked of BLOCKED_DOMAINS) {
    if (host === blocked || host.endsWith(`.${blocked}`)) {
      return { ok: false, reason: "adult or NSFW domain blocked" };
    }
  }

  // Catch obvious adult hostnames (e.g. mypornstream.com, freexxxhub.net, aigirlfriendnsfw.io)
  const hostStem = parts.slice(0, -1).join(".");
  if (/(porn|xxx|nsfw|hentai|onlyfans|fansly|chaturbate|stripchat|nudify|xvideos|xnxx|xhamster|erotica|camgirl|escort)/i.test(hostStem)) {
    return { ok: false, reason: "adult or NSFW domain blocked" };
  }

  const fullPath = `${parsed.pathname}${parsed.search}`;
  if (BLOCKED_URL_PATH_RE.test(fullPath)) {
    return { ok: false, reason: "adult or NSFW URL path blocked" };
  }

  return { ok: true };
}

function checkStringSafety(raw: string): ContentSafetyResult {
  if (!raw || !raw.trim()) return { ok: true };
  const lower = raw.toLowerCase();
  const norm = normalizeForSafety(raw);
  const deob = deobfuscate(raw);

  for (const candidate of [lower, norm, deob]) {
    if (EXPLICIT_TEXT_RE.test(candidate)) {
      return { ok: false, reason: "adult or NSFW content is not allowed" };
    }
    if (SEVERE_ABUSE_RE.test(candidate)) {
      return { ok: false, reason: "prohibited abusive language" };
    }
    for (const root of MULTILINGUAL_ADULT_ROOTS) {
      if (candidate.includes(root)) {
        return { ok: false, reason: "adult or NSFW content is not allowed" };
      }
    }
  }

  // Also scan any embedded URLs inside free-form text bodies/comments
  const embeddedUrls = raw.match(/(?:https?:\/\/|www\.)[^\s<>()]+/gi) ?? [];
  for (const u of embeddedUrls) {
    const urlCheck = checkUrlSafety(u);
    if (!urlCheck.ok) return urlCheck;
  }

  return { ok: true };
}

/**
 * Validate any user submission or public record across title, text, URL, and author.
 * Always deterministic and synchronous so it can run inside every API & render guard.
 */
export function checkContentSafety(input: {
  title?: string;
  text?: string;
  url?: string;
  author?: string;
}): ContentSafetyResult {
  if (input.url) {
    const urlRes = checkUrlSafety(input.url);
    if (!urlRes.ok) return urlRes;
  }
  for (const field of [input.title, input.text, input.author]) {
    if (!field) continue;
    const res = checkStringSafety(field);
    if (!res.ok) return res;
  }
  return { ok: true };
}

/** Boolean helper for render-time & sitemap/RSS safety filtering. */
export function isSafePublicRecord(title: string, text?: string, url?: string): boolean {
  return checkContentSafety({ title, text, url }).ok;
}
