import Link from "next/link";

/**
 * The locked desk door: shown on any /admin page (and other operator-only
 * rooms) when the operator session is missing. No data leaks — just the way
 * in. Copy can be tailored per room; the default is the admin desk door.
 */
export function AdminGate({
  title = "This desk is locked",
  message = "Sign in with the admin token to manage the engines.",
  nextPath = "/admin/manager",
}: {
  title?: string;
  message?: string;
  nextPath?: string;
} = {}) {
  const loginHref = nextPath && nextPath.startsWith("/")
    ? `/admin/login?next=${encodeURIComponent(nextPath)}`
    : "/admin/login";
  return (
    <main className="min-h-full bg-background">
      <div className="mx-auto max-w-md px-5 py-24 sm:px-8">
        <div className="brass-plaque p-8 text-center">
          <div className="museum-label-gold">Operator access</div>
          <h1 className="mt-2 font-serif-display text-2xl font-semibold text-ink">
            {title}
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-muted">{message}</p>
          <Link
            href={loginHref}
            className="gold-gradient mt-5 inline-flex rounded-sm px-5 py-2.5 text-[13px] font-semibold text-navy-deep transition hover:-translate-y-0.5"
          >
            Unlock
          </Link>
        </div>
      </div>
    </main>
  );
}
