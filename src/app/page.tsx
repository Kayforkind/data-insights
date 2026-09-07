import type { Metadata } from "next";

/**
 * The lobby under wraps. The full building exists behind these doors, but
 * until launch the front page shows only this: who is building and a way to
 * be told when the doors open. No details, no navigation, no leaks — and no
 * data reads, so it prerenders statically and serves from the CDN.
 */
export const metadata: Metadata = {
  title: "Navigators Insights — opening soon",
  description: "Something worth reading is being built here.",
  robots: { index: false, follow: false },
};

export default function SplashPage() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-navy-deep px-6 text-center text-white">
      {/* The same ambient language as the building: one lamp pool, quiet grain */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 45% at 50% 38%, rgba(201,155,69,0.16), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative">
        <div className="mx-auto flex h-16 w-16 items-center justify-center border border-gold/70 font-serif-display text-2xl font-semibold text-gold">
          NI
        </div>
        <h1 className="mt-8 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
          Navigators<span className="text-gold">Insights</span>
        </h1>
        <p className="mx-auto mt-5 max-w-sm text-sm leading-6 text-white/60">
          Something worth reading is being built here. The doors are not open yet.
        </p>

        <div className="mx-auto mt-10 flex w-fit items-center gap-3 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-white/75">
            Under active development
          </span>
        </div>

        <p className="mt-14 text-[10.5px] uppercase tracking-[0.3em] text-white/30">
          © {new Date().getFullYear()} · Navigators Insights
        </p>
      </div>
    </main>
  );
}
