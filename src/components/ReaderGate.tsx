"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STORAGE_UNLOCK_KEY = "ni_reader_v1";
const FIRST_SEEN_KEY = "ni_first_seen_v1";
const VISIT_DAY_KEY = "ni_visit_day_v1";
const DEFAULT_GATE_AFTER_MS = 60_000;

/** Essential legal, contact, profile, free health atlas, and admin routes stay exempt so readers can access urgent guides and manage bookmarks freely. */
const EXEMPT_PREFIXES = ["/privacy", "/terms", "/contact", "/admin", "/manager", "/profile", "/health"];

/** Known search engine, AI search, ad-compliance, and social link-preview crawlers are never gated (preserves 100% SEO/GEO & AdSense review). */
const CRAWLER_UA_RE =
  /googlebot|mediapartners-google|adsbot-google|google-adwords|google-display-ads-bot|google-inspectiontool|googleother|bingbot|slurp|duckduckbot|baiduspider|yandexbot|exasearchbot|claudebot|gptbot|oai-searchbot|perplexitybot|epochal|reflectionbot|ahrefsbot|semrushbot|facebookexternalhit|twitterbot|slackbot|discordbot|whatsapp|linkedinbot|applebot/i;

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

let memoryFirstSeenAt: number | null = null;

function isExemptPath(pathname: string): boolean {
  return EXEMPT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function hasLocalUnlock(): boolean {
  try {
    if (
      typeof document !== "undefined" &&
      document.cookie.split(";").some((c) => c.trim() === "ni_reader=1")
    ) {
      return true;
    }
    if (
      typeof window !== "undefined" &&
      window.localStorage.getItem(STORAGE_UNLOCK_KEY) === "1"
    ) {
      return true;
    }
  } catch {
    // storage unavailable
  }
  return false;
}

function resolveGateAfterMs(): number {
  try {
    const raw = new URLSearchParams(window.location.search).get("gate_ms");
    if (raw !== null && raw.trim() !== "") {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return Math.max(1000, Math.min(DEFAULT_GATE_AFTER_MS, Math.round(parsed)));
      }
    }
  } catch {
    // ignore URL parsing issues
  }
  return DEFAULT_GATE_AFTER_MS;
}

function isCrawlerClient(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has("gate_ms") || params.get("signup") === "1") {
      return false;
    }
  } catch {
    // ignore
  }
  return CRAWLER_UA_RE.test(navigator.userAgent || "");
}

function readOrInitFirstSeenAt(): number {
  const now = Date.now();
  try {
    const raw = window.localStorage.getItem(FIRST_SEEN_KEY);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed > 1_700_000_000_000 && parsed <= now + 60_000) {
        memoryFirstSeenAt = parsed;
        return parsed;
      }
    }
    window.localStorage.setItem(FIRST_SEEN_KEY, String(now));
  } catch {
    // fallback to module memory when localStorage is unavailable
  }
  if (memoryFirstSeenAt === null) {
    memoryFirstSeenAt = now;
  }
  return memoryFirstSeenAt;
}

/**
 * Hardened, crawler-safe 60-second reader registration gate.
 *
 * - SSR renders null so the full real page HTML is always indexed.
 * - Visitors preview the site freely for 60 seconds (tracked persistently via
 *   `ni_first_seen_v1` in localStorage across navigations and reloads).
 * - Once 60 seconds have elapsed, the modal locks in `"required"` mode with zero
 *   close/skip/Escape/backdrop bypass until POST /api/subscribe succeeds (200 OK).
 * - Prefills Location from Cloudflare's edge geo headers via GET /api/subscribe.
 * - Never gates registered readers, logged-in admins, crawlers, or /privacy /terms /contact /admin.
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
  const lastTrackedPathRef = useRef<string | null>(null);
  const prevModeRef = useRef<"closed" | "voluntary" | "required">("closed");

  const exempt = isExemptPath(pathname);

  // Privacy-safe first-party pageview beacon (skips bots & admin/manager routes).
  useEffect(() => {
    if (isCrawlerClient()) return;
    if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/manager" || pathname.startsWith("/manager/")) {
      return;
    }
    if (lastTrackedPathRef.current === pathname) return;
    lastTrackedPathRef.current = pathname;

    let newDailyVisitor = false;
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (window.localStorage.getItem(VISIT_DAY_KEY) !== today) {
        window.localStorage.setItem(VISIT_DAY_KEY, today);
        newDailyVisitor = true;
      }
    } catch {
      // ignore storage restrictions
    }

    const device = typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "desktop";
    const referrer = typeof document !== "undefined" ? document.referrer || "" : "";
    fetch("/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "pageview", path: pathname, newDailyVisitor, device, referrer }),
      keepalive: true,
    }).catch(() => {
      // best-effort telemetry — never affect UX
    });
  }, [pathname]);

  // Record 60s registration gate open transitions for the manager funnel view.
  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = mode;
    if (prev === "closed" && (mode === "voluntary" || mode === "required") && !isCrawlerClient()) {
      fetch("/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: mode === "required" ? "gate_required" : "gate_voluntary",
          path: pathname,
        }),
        keepalive: true,
      }).catch(() => {});
    }
  }, [mode, pathname]);

  // Initial client-side check for unlock state, crawler guard, and Cloudflare geo prefill.
  useEffect(() => {
    if (isCrawlerClient()) {
      return;
    }

    let alive = true;
    const initTimer = window.setTimeout(() => {
      if (!alive) return;
      const alreadyUnlocked = hasLocalUnlock();
      setUnlocked(alreadyUnlocked);

      if (!alreadyUnlocked) {
        const firstSeen = readOrInitFirstSeenAt();
        const gateAfterMs = resolveGateAfterMs();
        try {
          const params = new URLSearchParams(window.location.search);
          if (params.get("signup") === "1") {
            setMode(Date.now() - firstSeen >= gateAfterMs ? "required" : "voluntary");
          }
        } catch {
          // ignore
        }
      }
    }, 0);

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
        // fail open on geo prefill blip; gate still works with manual location input
      });

    const onManualOpen = () => {
      if (hasLocalUnlock()) return;
      const firstSeen = readOrInitFirstSeenAt();
      const gateAfterMs = resolveGateAfterMs();
      const mustLock = Date.now() - firstSeen >= gateAfterMs;
      setMode((cur) => (cur === "required" || mustLock ? "required" : "voluntary"));
    };
    const onUnlocked = () => {
      setUnlocked(true);
      setMode("closed");
    };

    window.addEventListener("ni:open-gate", onManualOpen);
    window.addEventListener("ni:unlocked", onUnlocked);
    return () => {
      alive = false;
      window.clearTimeout(initTimer);
      window.removeEventListener("ni:open-gate", onManualOpen);
      window.removeEventListener("ni:unlocked", onUnlocked);
    };
  }, []);

  // Persistent 60-second timer across route changes, reloads, and tab wakes.
  useEffect(() => {
    if (unlocked || exempt || isCrawlerClient()) {
      return;
    }

    const firstSeen = readOrInitFirstSeenAt();
    const gateAfterMs = resolveGateAfterMs();

    const checkElapsed = () => {
      if (hasLocalUnlock()) {
        setUnlocked(true);
        setMode("closed");
        return;
      }
      if (Date.now() - firstSeen >= gateAfterMs) {
        setMode("required");
        document.body.style.overflow = "hidden";
      }
    };

    const remainingMs = Math.max(0, gateAfterMs - (Date.now() - firstSeen));
    const timer = window.setTimeout(checkElapsed, remainingMs);
    const interval = window.setInterval(checkElapsed, 1000);

    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
    };
  }, [pathname, unlocked, exempt]);

  // Lock background scroll and block Escape dismissal while modal is open/required.
  useEffect(() => {
    if (mode === "closed" || unlocked || exempt) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mode === "required") {
          e.preventDefault();
          e.stopPropagation();
        } else {
          setMode("closed");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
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
      fetch("/api/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "gate_converted", path: pathname }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      setError("Could not reach the server — please try again.");
      setSubmitting(false);
    }
  }

  if (unlocked || exempt || mode === "closed") return null;

  const isRequired = mode === "required";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-gate-title"
      data-testid="reader-gate-modal"
      data-gate-mode={mode}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#060d19]/88 p-4 backdrop-blur-md"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-md border border-gold/45 bg-[#0c172b] p-6 text-white shadow-2xl sm:p-7">
        {!isRequired ? (
          <button
            type="button"
            onClick={() => setMode("closed")}
            aria-label="Close registration modal"
            className="absolute right-4 top-4 rounded-sm px-2 py-1 text-sm text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        ) : null}

        <div className="text-[10.5px] font-medium uppercase tracking-[0.24em] text-gold">
          {isRequired ? "Reader Pass Required · 100% Free" : "Reader Pass · Free Access"}
        </div>
        <h2
          id="reader-gate-title"
          className="mt-1.5 font-serif-display text-2xl font-semibold tracking-tight text-white sm:text-[26px]"
        >
          {isRequired
            ? "Subscribe free to continue reading Navigators Insights"
            : "Unlock full access to Navigators Insights"}
        </h2>
        <p className="mt-2 text-[13.5px] leading-6 text-white/75">
          {isRequired
            ? "Your preview has ended — enter your name, email, and location once for free unlimited access."
            : "Enter your name, email, and location once for free unlimited access — no password required."}
          {subscriberTotal != null && subscriberTotal > 0
            ? ` Join ${subscriberTotal.toLocaleString()} readers.`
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
            data-testid="gate-submit"
            disabled={submitting}
            className="gold-gradient w-full rounded-sm px-4 py-3 text-[14px] font-semibold text-navy-deep transition hover:brightness-105 disabled:opacity-60"
          >
            {submitting ? "Unlocking access…" : "Subscribe & unlock full access →"}
          </button>

          <p className="text-center text-[11px] leading-5 text-white/45">
            Free forever · No passwords · Never sold to third parties.{" "}
            <Link
              href="/about"
              className="underline decoration-gold/50 underline-offset-4 hover:text-gold"
            >
              About
            </Link>{" "}
            ·{" "}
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
            </Link>{" "}
            ·{" "}
            <Link
              href="/contact"
              className="underline decoration-gold/50 underline-offset-4 hover:text-gold"
            >
              Contact
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
