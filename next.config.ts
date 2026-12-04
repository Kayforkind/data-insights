import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev-tools badge overlaps buttons and images in the corner
  // of the page; keep it off so the UI is never obscured.
  devIndicators: false,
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
