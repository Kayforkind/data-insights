import type { Metadata } from "next";
import Link from "next/link";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { readSubscribers } from "@/lib/subscribers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Subscribers Admin — Navigators Insights",
  description: "Registered readers, locations, marketing opt-ins, and CSV export.",
  robots: { index: false, follow: false },
};

export default async function SubscribersAdminPage() {
  if (!(await isAdminSession())) return <AdminGate />;

  const all = await readSubscribers();
  const subscribers = [...all].sort((a, b) => b.addedAt - a.addedAt);
  const optedIn = subscribers.filter((s) => s.marketingConsent !== false).length;
  const fromGate = subscribers.filter((s) => s.source === "gate").length;
  const fromFooter = subscribers.length - fromGate;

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
              Captured from the metered reader pass and footer signup, stored in Cloudflare KV
              (<code className="text-xs">subscribers.json</code>).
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
            <div className="tnum mt-2 font-serif-display text-xl font-semibold text-ink">
              {fromGate} gate · {fromFooter} footer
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
      </div>
    </main>
  );
}
