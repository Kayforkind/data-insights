import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev-tools badge overlaps buttons and images in the corner
  // of the page; keep it off so the UI is never obscured.
  devIndicators: false,
  rewrites: async () => [
    {
      source: "/.well-known/security.txt",
      destination: "/api/security-txt",
    },
  ],
  redirects: async () => [
    { source: "/security.txt", destination: "/.well-known/security.txt", permanent: true },
    { source: "/security", destination: "/contact", permanent: true },
    { source: "/bugbounty", destination: "/contact", permanent: true },
    { source: "/bug-bounty", destination: "/contact", permanent: true },
    { source: "/responsible-disclosure", destination: "/contact", permanent: true },
    { source: "/vulnerability-disclosure", destination: "/contact", permanent: true },
    { source: "/privacy-policy", destination: "/privacy", permanent: true },
    { source: "/contact-us", destination: "/contact", permanent: true },
    { source: "/about-us", destination: "/about", permanent: true },
    { source: "/company", destination: "/about", permanent: true },
    { source: "/team", destination: "/about", permanent: true },
    { source: "/leadership", destination: "/about", permanent: true },
    { source: "/press", destination: "/about", permanent: true },
    { source: "/pricing", destination: "/", permanent: true },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // The site never frames others and must not be framed (clickjacking).
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        // Enforced CSP by default; set REPORT_ONLY_CSP=1 to fall back to report-only.
        ...(process.env.REPORT_ONLY_CSP === "1"
          ? [csp(true)]
          : [csp(false)]),
      ],
    },
    {
      source: "/trends",
      headers: [
        { key: "Cache-Control", value: "public, s-maxage=60, stale-while-revalidate=300" },
        { key: "CDN-Cache-Control", value: "public, max-age=60, stale-while-revalidate=300" },
      ],
    },
    {
      source: "/kits/:path*",
      headers: [
        { key: "Cache-Control", value: "public, s-maxage=60, stale-while-revalidate=300" },
        { key: "CDN-Cache-Control", value: "public, max-age=60, stale-while-revalidate=300" },
      ],
    },
    {
      source: "/sitemap.xml",
      headers: [
        { key: "Cache-Control", value: "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" },
        { key: "CDN-Cache-Control", value: "public, max-age=900, stale-while-revalidate=3600" },
      ],
    },
    {
      source: "/(robots\\.txt|llms\\.txt|ads\\.txt)",
      headers: [
        { key: "Cache-Control", value: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
        { key: "CDN-Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
      ],
    },
    {
      source: "/api/story-image/:path*",
      headers: [
        { key: "Cache-Control", value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800" },
        { key: "CDN-Cache-Control", value: "public, max-age=604800, stale-while-revalidate=604800" },
      ],
    },
  ],
};

function csp(reportOnly: boolean): { key: string; value: string } {
  const policy = [
    "default-src 'self'",
    // Next.js needs inline/eval for its runtime and hydration; styles use
    // inline Tailwind. Allow Cloudflare Web Analytics, Turnstile, and Google AdSense.
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://static.cloudflareinsights.com https://challenges.cloudflare.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.google.com https://*.googletagservices.com https://*.doubleclick.net https://*.googleadservices.com https://*.adtrafficquality.google https://*.gstatic.com https://fundingchoicesmessages.google.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    "connect-src 'self' https:",
    "font-src 'self' data:",
    "frame-src 'self' https:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
  return {
    key: reportOnly
      ? "Content-Security-Policy-Report-Only"
      : "Content-Security-Policy",
    value: policy,
  };
}

export default nextConfig;
