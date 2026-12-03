"use client";

import { useEffect, useState } from "react";

const TAGS = [
  "AI infrastructure",
  "Funding & M&A",
  "Security",
  "Policy & regulation",
  "Consumer tech",
  "Climate & deep tech",
  "Developer tooling",
  "Bio & health",
];

export function SubscribeForm({ source = "footer" }: { source?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [location, setLocation] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [tags, setTags] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/subscribe", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ suggestedLocation?: string | null }>) : null))
      .then((data) => {
        if (alive && data?.suggestedLocation) {
          setLocation((prev) => (prev.trim() ? prev : data.suggestedLocation ?? ""));
        }
      })
      .catch(() => {
        // optional prefill
      });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = (tag: string) =>
    setTags((current) =>
      current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag],
    );

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setMessage(null);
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
          source,
          requireProfile: true,
        }),
      });
      const data = (await res.json()) as { error?: string; total?: number; created?: boolean };
      if (!res.ok || data.error) {
        setState("error");
        setMessage(data.error ?? "Could not save that — try again in a moment.");
        return;
      }
      try {
        window.localStorage.setItem("ni_reader_v1", "1");
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent("ni:unlocked"));
      setState("done");
      setTotal(typeof data.total === "number" ? data.total : null);
      setMessage(
        data.created === false
          ? "You were already registered — your profile and desks are updated."
          : "Registered. Full access is unlocked and you are on the NavigatorsLab list.",
      );
    } catch {
      setState("error");
      setMessage("Could not reach the server — try again in a moment.");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-md border border-gold/40 bg-gold/[0.07] p-4">
        <p className="text-[13px] font-medium text-white">{message}</p>
        <p className="mt-1.5 text-[12px] leading-5 text-white/70">
          Your reader pass is active across Navigators Insights.
          {total != null ? ` ${total.toLocaleString()} registered readers on the list.` : ""}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="max-w-2xl">
      <div className="text-[10px] uppercase tracking-[0.2em] text-white/50">
        Join Navigators Insights
      </div>
      <p className="mt-1.5 text-[12.5px] leading-5 text-white/70">
        Unlock unlimited reading and receive founder briefings, new NavigatorsLab tool launches, and
        occasional updates.
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <input
          id="scout-name"
          type="text"
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          autoComplete="name"
          aria-label="Full name"
          className="min-w-0 rounded-sm border border-white/20 bg-white/5 px-3 py-2.5 text-[13px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
        />
        <input
          id="scout-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          autoComplete="email"
          aria-label="Email address"
          className="min-w-0 rounded-sm border border-white/20 bg-white/5 px-3 py-2.5 text-[13px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
        />
        <input
          id="scout-location"
          type="text"
          required
          minLength={2}
          maxLength={100}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="City, Country"
          autoComplete="address-level2"
          aria-label="Location (City, Country)"
          className="min-w-0 rounded-sm border border-white/20 bg-white/5 px-3 py-2.5 text-[13px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
        />
      </div>

      <fieldset className="mt-3">
        <legend className="text-[11px] text-white/50">Which desks matter to you? (optional)</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {TAGS.map((tag) => {
            const active = tags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggle(tag)}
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
      </fieldset>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-start gap-2 text-[11.5px] leading-5 text-white/65">
          <input
            type="checkbox"
            checked={marketingConsent}
            onChange={(e) => setMarketingConsent(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#d4a64a]"
          />
          <span>
            Send me NavigatorsLab briefings &amp; product updates (unsubscribe anytime —{" "}
            <a href="/privacy" className="underline decoration-gold/50 underline-offset-4 hover:text-gold">
              privacy
            </a>
            ).
          </span>
        </label>
        <button
          type="submit"
          disabled={state === "sending"}
          className="gold-gradient shrink-0 rounded-sm px-4 py-2.5 text-[13px] font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          {state === "sending" ? "Saving…" : "Join free"}
        </button>
      </div>

      {message ? (
        <p
          role="status"
          className={`mt-2 text-[12px] ${state === "error" ? "text-red-300" : "text-white/70"}`}
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
