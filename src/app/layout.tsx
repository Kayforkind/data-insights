import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { AmbientLayer } from "@/components/AmbientLayer";
import { DoorWipe } from "@/components/DoorWipe";
import { MobileTabBar } from "@/components/MobileTabBar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { THEME_BOOT_SCRIPT } from "@/lib/themeBoot";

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

export const metadata: Metadata = {
  title: "Navigators Insights — Intelligence Platform for Founders & Innovators",
  description:
    "Live source registry, theme taxonomy, and daily synthesized scout reports for founders and innovators — structured with 5W1H and forward-looking impact analysis.",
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Pre-launch the front page is the splash, so the room tabs must not leak
  // there. After LAUNCH_MODE=1, "/" is the atrium and the tabs return.
  const launched = process.env.LAUNCH_MODE === "1";
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${serif.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col pb-16 sm:pb-0">
        <ThemeProvider>
          {/* The building's shell: one lamp pool + one grain, under every room */}
          <AmbientLayer />
          {children}
          {/* Walking between rooms: View Transitions door-wipe (visual plan Phase 0) */}
          <DoorWipe />
          {/* App-style bottom navigation on phones */}
          <MobileTabBar hideOnSplash={!launched} />
        </ThemeProvider>
      </body>
    </html>
  );
}
