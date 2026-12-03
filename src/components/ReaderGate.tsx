"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STORAGE_UNLOCK_KEY = "ni_reader_v1";
const SESSION_PATHS_KEY = "ni_preview_paths_v1";
const SESSION_DISMISSED_KEY = "ni_gate_dismissed_v1";

/** Trust, legal, launch, contact, and operator routes are never gated. */
const EXEMPT_PREFIXES = [
  "/privacy",
  "/terms",
  "/about",
  "/methodology",
  "/sources",
  "/contact",
  "/launch",
  "/admin",
  "/agents",
];

const HN_SESSION_KEY = "ni_hn_session_v1";

const ORGANIC_SEARCH_REF_RE =
  /google\.|bing\.com|duckduckgo\.com|search\.yahoo\.com|perplexity\.ai|chatgpt\.com|claude\.ai|news\.ycombinator\.com/i;

function isHnVisitor(): boolean {
  try {
    if (window.sessionStorage.getItem(HN_SESSION_KEY) === "1") return true;
    const fromHnRef =
      typeof document !== "undefined" &&
      document.referrer.toLowerCase().includes("news.ycombinator.com");
    const params = new URLSearchParams(window.location.search);
    const fromHnQuery = params.get("ref") === "hn" || params.get("utm_source") === "hn";
    if (fromHnRef || fromHnQuery) {
      window.sessionStorage.setItem(HN_SESSION_KEY, "1");
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

function isDismissedThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

function isOrganicSearchArrival(): boolean {
  try {
    return typeof document !== "undefined" && ORGANIC_SEARCH_REF_RE.test(document.referrer);
  } catch {
    return false;
  }
}

/** Known search engine, AI search, and social link-preview crawlers are never gated (preserves 100% SEO/GEO indexing). */
const CRAWLER_UA_RE =
  /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|exasearchbot|claudebot|gptbot|oai-searchbot|perplexitybot|epochal|reflectionbot|ahrefsbot|semrushbot|facebookexternalhit|twitterbot|slackbot|discordbot|whatsapp|linkedinbot|applebot/i;

const DESK_TAGS = [
  "AI infrastructure",
  "Funding & M&A",
  "Security",
  "Policy & regulation",
  "Consumer tech",
  "Climate & deep tech",
  "Developer tooling",
  "Bio & health",
] as const;

function isExemptPath(pathname: string): boolean {
  return EXEMPT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function hasLocalUnlock(): boolean {
  try {
    if (typeof document !== "undefined" && document.cookie.split(";").some((c) => c.trim() === "ni_reader=1")) {
      return true;
    }
    if (typeof window !== "undefined" && window.localStorage.getItem(STORAGE_UNLOCK_KEY) === "1") {
      return true;
    }
  } catch {
    // storage unavailable
  }
  return false;
}

function readVisitedPaths(): string[] {
  try {
    const raw = window.sessionStorage.getItem(SESSION_PATHS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function recordVisitedPath(pathname: string): string[] {
  const existing = readVisitedPaths();
  if (!existing.includes(pathname)) {
    const next = [...existing, pathname].slice(-20);
    try {
      window.sessionStorage.setItem(SESSION_PATHS_KEY, JSON.stringify(next));
    } catch {
      // sessionStorage unavailable
    }
    return next;
  }
  return existing;
}

/**
 * SEO- and crawler-safe metered reader registration gate.
 *
 * - SSR renders null so the full real page HTML is always indexed.
 * - First non-exempt page lets the visitor preview the briefing freely, then opens
 *   the required registration pass after 20s + scroll (or 35s) — or immediately on
 *   their second distinct page view.
 * - Prefills Location from Cloudflare's edge geo headers via GET /api/subscribe.
 * - Never gates logged-in admins, registered readers, crawlers, or trust/legal pages.
 */
export function ReaderGate() {
  const pathname = usePathname() || "/";
  const [unlocked, setUnlocked] = useState<boolean>(true);
  const [mode, setMode] = useState<"closed" | "voluntary" | "required">("closed");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [tags, setTags] = useState<string[]>([]);
  const [showDesks, setShowDesks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscriberTotal, setSubscriberTotal] = useState<number | null>(null);

  const exempt = isExemptPath(pathname);

  // Initial client-side check for unlock state, crawler guard, and Cloudflare geo prefill.
  useEffect(() => {
    if (CRAWLER_UA_RE.test(navigator.userAgent) || isHnVisitor()) {
      setUnlocked(true);
      setMode("closed");
      return;
    }

    const alreadyUnlocked = hasLocalUnlock();
    setUnlocked(alreadyUnlocked);

    let alive = true;
    fetch("/api/subscribe", { cache: "no-store" })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              count?: number;
              suggestedLocation?: string | null;
              unlocked?: boolean;
            }>)
          : null,
      )
      .then((data) => {
        if (!alive || !data) return;
        if (typeof data.count === "number") setSubscriberTotal(data.count);
        if (data.suggestedLocation) {
          setLocation((prev) => (prev.trim() ? prev : data.suggestedLocation ?? ""));
        }
        if (data.unlocked) {
          setUnlocked(true);
          setMode("closed");
          try {
            window.localStorage.setItem(STORAGE_UNLOCK_KEY, "1");
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // fail open on network blip; gate still works with manual location input
      });

    const onManualOpen = () => {
      if (hasLocalUnlock()) return;
      setMode((cur) => (cur === "required" ? "required" : "voluntary"));
    };
    const onUnlocked = () => {
      setUnlocked(true);
      setMode("closed");
    };

    window.addEventListener("ni:open-gate", onManualOpen);
    window.addEventListener("ni:unlocked", onUnlocked);
    return () => {
      alive = false;
      window.removeEventListener("ni:open-gate", onManualOpen);
      window.removeEventListener("ni:unlocked", onUnlocked);
    };
  }, []);

  // Metered preview logic across route changes.
  useEffect(() => {
    if (unlocked || exempt) {
      if (exempt && mode === "required") {
        // Keep trust/legal links readable when clicked from inside the gate.
        setMode("closed");
      }
      return;
    }
    if (CRAWLER_UA_RE.test(navigator.userAgent) || isDismissedThisSession()) return;

    const visited = recordVisitedPath(pathname);
    // Let organic search arrivals read their first landing page freely without an
    // intrusive full-screen interstitial; gently invite after a second page or deep scroll.
    const thresholdPages = isOrganicSearchArrival() ? 3 : 2;
    if (visited.length >= thresholdPages) {
      setMode("required");
      return;
    }

    // 1st page preview: let the visitor read for 25s + scroll (or 45s max) before inviting.
    let elapsed20 = false;
    let scrolled = window.scrollY > 380;

    const maybeOpen = () => {
      if (hasLocalUnlock() || isDismissedThisSession()) return;
      if (elapsed20 && scrolled) {
        setMode("required");
      }
    };

    const onScroll = () => {
      if (window.scrollY > 380) {
        scrolled = true;
        maybeOpen();
      }
    };

    const t20 = window.setTimeout(() => {
      elapsed20 = true;
      maybeOpen();
    }, 25_000);

    const t35 = window.setTimeout(() => {
      if (!hasLocalUnlock() && !isDismissedThisSession() && !isOrganicSearchArrival()) {
        setMode("required");
      }
    }, 45_000);

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(t20);
      window.clearTimeout(t35);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname, unlocked, exempt, mode]);

  // Lock background scroll while modal is open.
  useEffect(() => {
    if (mode === "closed" || unlocked || exempt) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mode, unlocked, exempt]);

  const toggleTag = (tag: string) =>
    setTags((cur) => (cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag]));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          location,
          marketingConsent,
          tags,
          source: "gate",
          requireProfile: true,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not complete registration — please check your details.");
        setSubmitting(false);
        return;
      }
      try {
        window.localStorage.setItem(STORAGE_UNLOCK_KEY, "1");
      } catch {
        // ignore
      }
      setUnlocked(true);
      setMode("closed");
      window.dispatchEvent(new CustomEvent("ni:unlocked"));
    } catch {
      setError("Could not reach the server — please try again.");
      setSubmitting(false);
    }
  }

  if (unlocked || exempt || mode === "closed") return null;

  const dismissGate = () => {
    try {
      window.sessionStorage.setItem(SESSION_DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
    setMode("closed");
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-gate-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#060d19]/80 p-4 backdrop-blur-md"
    >
      <div className="relative w-full max-w-lg overflow-y-auto rounded-md border border-gold/40 bg-[#0c172b] p-6 text-white shadow-2xl sm:p-7 max-h-[92vh]">
        <button
          type="button"
          onClick={dismissGate}
          aria-label="Close registration modal"
          className="absolute right-4 top-4 rounded-sm px-2 py-1 text-sm text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>

        <div className="text-[10.5px] font-medium uppercase tracking-[0.24em] text-gold">
          Reader Pass · Free Access
        </div>
        <h2
          id="reader-gate-title"
          className="mt-1.5 font-serif-display text-2xl font-semibold tracking-tight text-white sm:text-[26px]"
        >
          Unlock full access to Navigators Insights
        </h2>
        <p className="mt-2 text-[13.5px] leading-6 text-white/75">
          Register once (free) to keep reading every live trend board, story analysis, and weekly
          briefing—and receive occasional NavigatorsLab product launches and founder digests.
          {subscriberTotal != null && subscriberTotal > 0
            ? ` Join ${subscriberTotal.toLocaleString()} registered readers.`
            : ""}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label
              htmlFor="gate-name"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/65"
            >
              Full name <span className="text-gold">*</span>
            </label>
            <input
              id="gate-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              autoComplete="name"
              className="mt-1.5 w-full rounded-sm border border-white/20 bg-white/[0.06] px-3 py-2.5 text-[14px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="gate-email"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/65"
            >
              Email address <span className="text-gold">*</span>
            </label>
            <input
              id="gate-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              className="mt-1.5 w-full rounded-sm border border-white/20 bg-white/[0.06] px-3 py-2.5 text-[14px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="gate-location"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/65"
            >
              Location (City, Country) <span className="text-gold">*</span>
            </label>
            <input
              id="gate-location"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Austin, TX, US"
              autoComplete="address-level2"
              className="mt-1.5 w-full rounded-sm border border-white/20 bg-white/[0.06] px-3 py-2.5 text-[14px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowDesks((v) => !v)}
              className="text-[11.5px] font-medium text-gold/85 underline decoration-gold/40 underline-offset-4 transition hover:text-gold"
            >
              {showDesks ? "Hide topic desks" : "+ Pick topic desks you follow (optional)"}
            </button>
            {showDesks ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DESK_TAGS.map((tag) => {
                  const active = tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      aria-pressed={active}
                      className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                        active
                          ? "border-gold bg-gold/15 text-gold"
                          : "border-white/20 text-white/65 hover:border-gold/60 hover:text-gold"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <label className="flex items-start gap-2.5 rounded-sm border border-white/10 bg-white/[0.03] p-3 text-[12px] leading-5 text-white/75">
            <input
              type="checkbox"
              checked={marketingConsent}
              onChange={(e) => setMarketingConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#d4a64a]"
            />
            <span>
              Send me NavigatorsLab founder briefings, new tool launches, and occasional updates
              (unsubscribe anytime).
            </span>
          </label>

          {error ? (
            <p role="alert" className="text-[12.5px] font-medium text-red-300">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="gold-gradient w-full rounded-sm px-4 py-3 text-[14px] font-semibold text-navy-deep transition hover:brightness-105 disabled:opacity-60"
          >
            {submitting ? "Unlocking access…" : "Continue reading for free →"}
          </button>

          <button
            type="button"
            onClick={dismissGate}
            className="w-full py-1 text-center text-xs text-white/60 underline decoration-white/30 underline-offset-4 transition hover:text-white"
          >
            Not now — continue reading →
          </button>

          <p className="text-center text-[11px] leading-5 text-white/45">
            Free forever · No passwords · Never sold to third parties.{" "}
            <Link
              href="/privacy"
              className="underline decoration-gold/50 underline-offset-4 hover:text-gold"
            >
              Privacy
            </Link>{" "}
            ·{" "}
            <Link
              href="/terms"
              className="underline decoration-gold/50 underline-offset-4 hover:text-gold"
            >
              Terms
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
