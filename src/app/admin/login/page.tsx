import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { ADMIN_COOKIE } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign-in — Navigators Insights",
  robots: { index: false, follow: false },
};

/**
 * The admin gate's front door: one token field. On success the token is set
 * as an HttpOnly cookie and the operator is sent where they were heading.
 * The form POSTs to a route handler so no client JS is required.
 */
export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const next = sp.next && sp.next.startsWith("/") ? sp.next : "/admin/manager";

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <div className="mx-auto max-w-md px-5 py-20 sm:px-8">
        <div className="brass-plaque p-8">
          <div className="museum-label-gold">Operator access</div>
          <h1 className="mt-2 font-serif-display text-3xl font-semibold text-ink">
            Admin sign-in
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-muted">
            Enter the shared admin token (the <code className="text-ink-soft">ADMIN_TOKEN</code>{" "}
            secret). It is stored as an HttpOnly cookie on this device.
          </p>
          {sp.error ? (
            <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-700">
              Wrong token — try again.
            </p>
          ) : null}
          <form action="/api/admin/login" method="post" className="mt-5 space-y-3">
            <input type="hidden" name="next" value={next} />
            <input
              type="password"
              name="token"
              required
              autoFocus
              placeholder="Admin token"
              className="w-full rounded-sm border border-rule bg-surface px-3 py-2.5 text-[14px] text-ink outline-none transition focus:border-gold"
            />
            <button
              type="submit"
              className="gold-gradient w-full rounded-sm px-4 py-2.5 text-[13.5px] font-semibold text-navy-deep transition hover:-translate-y-0.5"
            >
              Unlock the desk
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

export { ADMIN_COOKIE };
