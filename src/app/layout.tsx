import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { AmbientLayer } from "@/components/AmbientLayer";
import { DoorWipe } from "@/components/DoorWipe";
import { MobileTabBar } from "@/components/MobileTabBar";
import { ReaderGate } from "@/components/ReaderGate";
import { SiteFooter } from "@/components/SiteFooter";
import { ThemeProvider } from "@/components/ThemeProvider";
import { JsonLd } from "@/components/JsonLd";
import { THEME_BOOT_SCRIPT } from "@/lib/themeBoot";
import { readAdSenseConfig } from "@/lib/adsense";
import { absUrl, siteUrl } from "@/lib/siteUrl";
import { navRooms } from "@/lib/navRooms";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const serif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
  display: "swap",
});

/**
 * `metadataBase` is what makes a relative `alternates.canonical` legal — before
 * it existed every room inherited the same home-page metadata, so /report,
 * /trends and /weekly all told a crawler they were the front page.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Navigators Insights — Daily AI, Cybersecurity, DevTools & Founder Signals",
  description:
    "Daily synthesized intelligence briefs, live trend boards, startup ideas, and a Hacker News–style builder launch feed for technical founders and engineers.",
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": "/feed.xml",
    },
  },
  verification: {
    google: "9LX2Q4MIcZeFGmYnPexOyrZoUJmLK0OVlTl06BvMIT8",
  },
  openGraph: {
    type: "website",
    siteName: "Navigators Insights",
    title: "Navigators Insights — Tech, AI & Founder Intelligence",
    description:
      "Daily synthesized intelligence briefs, live trend boards, startup ideas, and founder product launches built from public signals.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Navigators Insights",
    description:
      "Daily AI, cybersecurity, developer tools & startup intelligence for technical founders.",
  },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/icon.svg" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "NavigatorsInsights",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c172b",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Pre-launch the front page is the splash, so the room tabs must not leak
  // there. After LAUNCH_MODE=1, "/" is the atrium and the tabs return.
  const launched = process.env.LAUNCH_MODE === "1";
  // Which rooms exist right now (the Hall of Fame is gated on dossiers).
  const [{ showInspiration }, adSense] = await Promise.all([navRooms(), readAdSenseConfig()]);
  const loadAdSense = adSense.enabled && Boolean(adSense.clientId);
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        {loadAdSense ? (
          <>
            <meta name="google-adsense-account" content={adSense.clientId} />
            <script
              async
              src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adSense.clientId)}`}
              crossOrigin="anonymous"
            />
          </>
        ) : null}
        <JsonLd
          data={[
            {
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "NavigatorsLab",
              url: "https://navigatorslab.com",
              sameAs: ["https://github.com/Kayforkind", "https://insights.navigatorslab.com"],
              contactPoint: {
                "@type": "ContactPoint",
                contactType: "editorial",
                email: "ceo@navigatorslab.com",
                url: absUrl("/contact"),
              },
            },
            {
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Navigators Insights",
              url: absUrl("/"),
              description:
                "Daily synthesized AI, cybersecurity, developer tools, and startup intelligence for technical founders.",
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: `${absUrl("/search")}?q={search_term_string}`,
                },
                "query-input": "required name=search_term_string",
              },
            },
          ]}
        />
      </head>
      <body className="min-h-full flex flex-col pb-16 sm:pb-0">
        <ThemeProvider>
          {/* The building's shell: one lamp pool + one grain, under every room */}
          <AmbientLayer />
          {children}
          {/* Attribution + trust links on every public surface (hidden on the
              operator desks by the gate inside). */}
          <SiteFooter />
          {/* Walking between rooms: View Transitions door-wipe (visual plan Phase 0) */}
          <DoorWipe />
          {/* SEO-safe metered reader pass: 1 free preview, then quick registration */}
          <ReaderGate />
          {/* App-style bottom navigation on phones */}
          <MobileTabBar hideOnSplash={!launched} showInspiration={showInspiration} />
        </ThemeProvider>
      </body>
    </html>
  );
}
