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
        // CSP starts report-only so violations surface in the console without
        // breaking anything. After a quiet week, flip enforceCsp to true.
        ...(process.env.ENFORCE_CSP === "1"
          ? [csp(false)]
          : [csp(true)]),
      ],
    },
  ],
};

function csp(reportOnly: boolean): { key: string; value: string } {
  const policy = [
    "default-src 'self'",
    // Next.js needs inline/eval for its runtime and hydration; styles use
    // inline Tailwind. Tightening this needs nonces — tracked in the backlog.
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' https:",
    "connect-src 'self' https:",
    "font-src 'self' data:",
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
