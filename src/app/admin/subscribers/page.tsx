import type { Metadata } from "next";
import Link from "next/link";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { readSubscribers } from "@/lib/subscribers";
import { readAllLaunchesAdmin } from "@/lib/productLaunches";
import { readContactMessages } from "@/lib/contactMessages";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Subscribers Admin — Navigators Insights",
  description: "Registered readers, locations, marketing opt-ins, and CSV export.",
  robots: { index: false, follow: false },
};

export default async function SubscribersAdminPage() {
  if (!(await isAdminSession())) return <AdminGate />;

  const [all, launches, contactMessages] = await Promise.all([
    readSubscribers(),
    readAllLaunchesAdmin(),
    readContactMessages(),
  ]);
  const subscribers = [...all].sort((a, b) => b.addedAt - a.addedAt);
  const optedIn = subscribers.filter((s) => s.marketingConsent !== false).length;
  const fromToolsHome = subscribers.filter((s) => s.source.startsWith("navigatorslab-")).length;
  const fromGate = subscribers.filter((s) => s.source === "gate").length;
  const fromOther = subscribers.length - fromToolsHome - fromGate;

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4 px-5 py-8 sm:px-8">
          <div>
            <div className="text-[10.5px] uppercase tracking-[0.24em] text-gold">
              Admin Desk · Audience
            </div>
            <h1 className="mt-1 font-serif-display text-3xl font-semibold tracking-tight text-ink">
              Registered Readers &amp; Leads
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Captured from <code className="text-xs">navigatorslab.com</code> (home &amp; tools),
              the metered Insights reader pass, and footer signup — stored in Cloudflare KV (
              <code className="text-xs">subscribers.json</code>).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/admin/trends"
              className="rounded-sm border border-rule px-3.5 py-2 text-xs font-medium text-ink-soft transition hover:border-gold hover:text-gold"
            >
              Trends Admin
            </Link>
            <a
              href="/api/admin/subscribers?format=csv"
              className="gold-gradient rounded-sm px-4 py-2 text-xs font-semibold text-navy-deep transition hover:brightness-105"
            >
              Download CSV ({subscribers.length})
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="paper-card p-5">
            <div className="text-[10.5px] uppercase tracking-[0.2em] text-muted">Total readers</div>
            <div className="tnum mt-2 font-serif-display text-3xl font-semibold text-ink">
              {subscribers.length.toLocaleString()}
            </div>
          </div>
          <div className="paper-card p-5">
            <div className="text-[10.5px] uppercase tracking-[0.2em] text-muted">
              Marketing opt-in
            </div>
            <div className="tnum mt-2 font-serif-display text-3xl font-semibold text-gold">
              {optedIn.toLocaleString()}
            </div>
          </div>
          <div className="paper-card p-5">
            <div className="text-[10.5px] uppercase tracking-[0.2em] text-muted">
              Source breakdown
            </div>
            <div className="tnum mt-2 font-serif-display text-lg font-semibold text-ink">
              {fromToolsHome} tools/home · {fromGate} insights gate · {fromOther} footer
            </div>
          </div>
        </div>

        <section className="mt-8 overflow-x-auto rounded-md border border-rule bg-surface">
          {subscribers.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">
              No registered readers yet. New signups from the metered gate and footer will appear
              here immediately and can be exported as CSV anytime.
            </div>
          ) : (
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.16em] text-muted">
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Location</th>
                  <th className="px-4 py-3 font-medium">Marketing</th>
                  <th className="px-4 py-3 font-medium">Desks</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Joined (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {subscribers.map((s) => (
                  <tr key={s.email} className="hover:bg-surface-2/60">
                    <td className="px-4 py-3 font-medium text-ink">{s.name ?? "—"}</td>
                    <td className="px-4 py-3 text-ink-soft">{s.email}</td>
                    <td className="px-4 py-3 text-ink-soft">
                      {s.location ?? "—"}
                      {s.detectedGeo && s.detectedGeo !== s.location ? (
                        <span className="ml-1.5 text-[11px] text-muted">({s.detectedGeo})</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          s.marketingConsent !== false
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-white/10 text-muted"
                        }`}
                      >
                        {s.marketingConsent !== false ? "Opted in" : "Access only"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {s.tags.length > 0 ? s.tags.join(", ") : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs uppercase tracking-wider text-muted">
                      {s.source}
                    </td>
                    <td className="tnum px-4 py-3 text-xs text-muted">
                      {new Date(s.addedAt).toISOString().replace("T", " ").slice(0, 16)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Product Launches (with private founder business emails) */}
        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              Product Launches ({launches.length})
            </h2>
            <Link href="/launch" className="text-xs text-gold underline underline-offset-4">
              View public /launch board →
            </Link>
          </div>
          <div className="mt-3 overflow-x-auto rounded-md border border-rule bg-surface">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.16em] text-muted">
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Founder</th>
                  <th className="px-4 py-3 font-medium">Business Email</th>
                  <th className="px-4 py-3 font-medium">Votes</th>
                  <th className="px-4 py-3 font-medium">Submitted (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {launches.map((l) => (
                  <tr key={l.id} className="hover:bg-surface-2/60">
                    <td className="px-4 py-3 font-medium text-ink">
                      <a
                        href={l.productUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline decoration-gold/40 underline-offset-4 hover:text-gold"
                      >
                        {l.productName} ↗
                      </a>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">{l.category}</td>
                    <td className="px-4 py-3 text-ink-soft">{l.founderName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gold">{l.founderEmail}</td>
                    <td className="tnum px-4 py-3 font-semibold text-ink">{l.votes}</td>
                    <td className="tnum px-4 py-3 text-xs text-muted">
                      {new Date(l.createdAt).toISOString().replace("T", " ").slice(0, 16)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Contact Us Inbox */}
        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              Contact Inbox ({contactMessages.length})
            </h2>
            <Link href="/contact" className="text-xs text-gold underline underline-offset-4">
              View /contact page →
            </Link>
          </div>
          <div className="mt-3 space-y-3">
            {contactMessages.length === 0 ? (
              <div className="rounded-md border border-rule bg-surface p-6 text-center text-sm text-muted">
                No contact form messages yet. Direct email inquiries go to{" "}
                <span className="font-mono text-xs text-ink-soft">ceo@navigatorslab.com</span>.
              </div>
            ) : (
              contactMessages.map((m) => (
                <article key={m.id} className="paper-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <div>
                      <strong className="text-ink">{m.name}</strong> ·{" "}
                      <a href={`mailto:${m.email}`} className="text-gold underline">
                        {m.email}
                      </a>{" "}
                      · <span className="rounded-full bg-surface-2 px-2 py-0.5">{m.topic}</span>
                    </div>
                    <span className="tnum">
                      {new Date(m.createdAt).toISOString().replace("T", " ").slice(0, 16)} UTC
                    </span>
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                    {m.message}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
