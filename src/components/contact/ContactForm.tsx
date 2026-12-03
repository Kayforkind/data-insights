"use client";

import Script from "next/script";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { ContactTopic } from "@/lib/contactMessages";

type TurnstileWidgetId = string;

export function ContactForm({
  topics,
  sitekey,
}: {
  topics: readonly ContactTopic[];
  sitekey: string;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<ContactTopic>(topics[0]);
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const renderWidget = useCallback(() => {
    if (!sitekey || !window.turnstile || !containerRef.current || widgetIdRef.current !== null) {
      return;
    }
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey,
      action: "contact_message",
      theme: "dark",
      callback: (t) => setToken(t),
      "expired-callback": () => setToken(""),
      "error-callback": () => setToken(""),
    });
  }, [sitekey]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.turnstile) {
      renderWidget();
    }
  }, [renderWidget]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (!token) {
      setError("Please complete the anti-bot verification first.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          topic,
          message,
          company_fax: honeypot,
          turnstileToken: token,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Could not send message — please try again.");
        return;
      }
      setSent(true);
      setName("");
      setEmail("");
      setMessage("");
      setHoneypot("");
    } catch {
      setError("Could not reach the server — you can also email ceo@navigatorslab.com directly.");
    } finally {
      setSubmitting(false);
      setToken("");
      if (widgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
      }
    }
  }

  return (
    <>
      {sitekey ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderWidget}
        />
      ) : null}

      {sent ? (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 p-5">
          <p className="text-sm font-semibold text-emerald-300">Message received.</p>
          <p className="mt-1.5 text-xs leading-5 text-ink-soft">
            Thank you for reaching out to NavigatorsLab. Your note has been logged to our team desk,
            and you can also follow up directly at{" "}
            <a
              href="mailto:ceo@navigatorslab.com"
              className="text-gold underline decoration-gold/50 underline-offset-4"
            >
              ceo@navigatorslab.com
            </a>
            .
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="contact-fax">Leave blank</label>
            <input
              id="contact-fax"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="contact-name"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                Your name <span className="text-gold">*</span>
              </label>
              <input
                id="contact-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                Email address <span className="text-gold">*</span>
              </label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="contact-topic"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
            >
              Topic
            </label>
            <select
              id="contact-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value as ContactTopic)}
              className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
            >
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="contact-message"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
            >
              Message <span className="text-gold">*</span>
            </label>
            <textarea
              id="contact-message"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can we help?"
              className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
            />
          </div>

          <div ref={containerRef} />

          {error ? (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting || (Boolean(sitekey) && !token)}
            className="gold-gradient rounded-sm px-5 py-2.5 text-sm font-semibold text-navy-deep transition hover:brightness-105 disabled:opacity-60"
          >
            {submitting ? "Sending…" : "Send message →"}
          </button>
        </form>
      )}
    </>
  );
}
