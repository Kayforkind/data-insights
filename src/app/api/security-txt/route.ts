/**
 * RFC 9116 security disclosure file, mapped from `/.well-known/security.txt`
 * via `next.config.ts` rewrites so security researchers and crawlers receive
 * a clean cached 200 instead of 404 noise.
 */
export async function GET() {
  const body = [
    "Contact: https://insights.navigatorslab.com/contact",
    "Canonical: https://insights.navigatorslab.com/.well-known/security.txt",
    "Policy: https://insights.navigatorslab.com/terms",
    "Preferred-Languages: en",
    "Expires: 2027-12-31T23:59:59.000Z",
    "",
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
      "CDN-Cache-Control": "public, max-age=604800",
    },
  });
}
