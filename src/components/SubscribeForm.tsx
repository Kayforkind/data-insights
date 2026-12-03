"use client";

import { useState } from "react";

/**
 * The Daily Scout signup.
 *
 * The site had no acquisition path at all: a reader who liked the brief had
 * nothing to click and no way back tomorrow. This is the thinnest honest
 * version — an address and which desks you care about — and it states plainly
 * that the daily send is not connected yet, because collecting an address under
 * an implied "we'll email you tomorrow" would be the same category of
 * overclaiming as printing a headline as our assessment.
 */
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
  const [email, setEmail] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);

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
        body: JSON.stringify({ email, tags, source }),
      });
      const data = (await res.json()) as { error?: string; total?: number; created?: boolean };
      if (!res.ok || data.error) {
        setState("error");
        setMessage(data.error ?? "Could not save that — try again in a moment.");
        return;
      }
      setState("done");
      setTotal(typeof data.total === "number" ? data.total : null);
      setMessage(
        data.created === false
          ? "You were already on the list — your desks are updated."
          : "Saved. You are on the list.",
      );
    } catch {
      setState("error");
      setMessage("Could not reach the server — try again in a moment.");
    }
  }

  if (state === "done") {
    return (
      <div className="rounded-md border border-gold/40 bg-gold/[0.07] p-4">
        <p className="text-[13px] font-medium text-ink">{message}</p>
        <p className="mt-1.5 text-[12px] leading-5 text-ink-soft">
          No mail is being sent yet — delivery is not connected, and we will not pretend otherwise.
          Your address is stored so the first issue reaches you the day it is, and nothing else is
          done with it.
          {total != null ? ` You are one of ${total} waiting.` : ""}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="max-w-xl">
      <label htmlFor="scout-email" className="block text-[10px] uppercase tracking-[0.2em] text-white/50">
        Get the Daily Scout
      </label>
      <p className="mt-1.5 text-[12.5px] leading-5 text-white/70">
        One email a morning: the three questions answered, the six signals behind them, and what we
        skipped.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          id="scout-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          autoComplete="email"
          className="min-w-0 flex-1 rounded-sm border border-white/20 bg-white/5 px-3 py-2.5 text-[13px] text-white placeholder:text-white/35 focus:border-gold focus:outline-none"
        />
        <button
          type="submit"
          disabled={state === "sending"}
          className="gold-gradient shrink-0 rounded-sm px-4 py-2.5 text-[13px] font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-60"
        >
          {state === "sending" ? "Saving…" : "Join the list"}
        </button>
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

      <p className="mt-3 text-[11px] leading-5 text-white/40">
        No mail is sent yet: delivery is not connected. Choosing desks now is what decides which
        edition you get when it is. One address, no tracking, removal on request — see the{" "}
        <a href="/privacy" className="underline decoration-gold/50 underline-offset-4 hover:text-gold">
          privacy page
        </a>
        .
      </p>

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
