import Link from "next/link";

/**
 * Root not-found (app/not-found.tsx). Every dead link lands in a styled room
 * with a directory, not a blank 404.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-full items-center justify-center bg-background px-5">
      <div className="brass-plaque max-w-md p-8 text-center">
        <div className="museum-label-gold">No such room</div>
        <h1 className="mt-2 font-serif-display text-3xl font-semibold text-ink">404</h1>
        <p className="mt-2 text-[13px] leading-5 text-muted">
          There is no room at this address. The building directory below covers
          everything that exists.
        </p>
        <nav className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-2 text-[13px] font-semibold">
          <Link href="/atrium" className="text-gold hover:text-gold-soft">Atrium</Link>
          <Link href="/report" className="text-ink hover:text-gold">Daily briefing</Link>
          <Link href="/trends" className="text-ink hover:text-gold">Trending now</Link>
          <Link href="/ideas" className="text-ink hover:text-gold">Ideas</Link>
          <Link href="/inspiration" className="text-ink hover:text-gold">Hall of Fame</Link>
          <Link href="/search" className="text-ink hover:text-gold">Search</Link>
        </nav>
      </div>
    </main>
  );
}
