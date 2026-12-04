import type { NewsCategory } from "./types";
import { categoryColor } from "./categories";

/**
 * Per-category visual identity. Each news section gets its own gradient,
 * animated backdrop pattern, optional Three.js hero scene, icon, and tagline —
 * so Gaming feels like a game HUD, Space like an observatory, Politics like
 * the press gallery, and so on.
 */
export type BackdropPattern =
  | "grid"        // drifting blueprint grid
  | "circuit"     // animated circuit traces
  | "neural"      // nodes + firing edges
  | "waves"       // layered sine waves
  | "stripes"     // diagonal ticker stripes
  | "pulse"       // concentric radar pulses
  | "helix"       // DNA double helix
  | "globe"       // rotating meridians
  | "bars"        // rising market bars
  | "molecules"   // orbiting molecules
  | "dots"        // soft dot field
  | "scene3d";    // Three.js canvas (gaming / space)

export interface CategoryTheme {
  icon: string;
  tagline: string;
  pattern: BackdropPattern;
  /** Hero gradient [from, to] as hex colors. */
  gradient: [string, string];
  /** Optional Three.js scene key rendered inside the hero. */
  scene3d?: "gaming" | "space";
  /** Text color that stays legible on the gradient. */
  onDark?: string;
}

export const CATEGORY_THEMES: Record<NewsCategory, CategoryTheme> = {
  "Top News": {
    icon: "📰",
    tagline: "The pulse of everything moving",
    pattern: "stripes",
    gradient: ["#8a6529", "#e2bd6f"],
  },
  AI: {
    icon: "🤖",
    tagline: "Machines are learning. Fast.",
    pattern: "neural",
    gradient: ["#2e1065", "#7c3aed"],
  },
  "Software & Dev": {
    icon: "💻",
    tagline: "Where builders build",
    pattern: "circuit",
    gradient: ["#1e1b4b", "#4f46e5"],
  },
  "Robotics & Makers": {
    icon: "🦾",
    tagline: "Machines that move, hands that build",
    pattern: "pulse",
    gradient: ["#311204", "#ea580c"],
  },
  "Web3 & Crypto": {
    icon: "🪙",
    tagline: "On-chain signal, zero hype",
    pattern: "bars",
    gradient: ["#2b2205", "#eab308"],
  },
  "Startups & Products": {
    icon: "📣",
    tagline: "Fresh launches, day zero",
    pattern: "dots",
    gradient: ["#0a2413", "#16a34a"],
  },
  Gaming: {
    icon: "🎮",
    tagline: "Press start on the signal",
    pattern: "scene3d",
    scene3d: "gaming",
    gradient: ["#0b1026", "#2563eb"],
  },
  Cybersecurity: {
    icon: "🛡️",
    tagline: "See the threat before it sees you",
    pattern: "circuit",
    gradient: ["#2b0a0e", "#dc2626"],
  },
  Politics: {
    icon: "🏛️",
    tagline: "Where power and policy move",
    pattern: "stripes",
    gradient: ["#3d0a17", "#9f1239"],
  },
  "US Domestic": {
    icon: "🇺🇸",
    tagline: "The national signal map",
    pattern: "grid",
    gradient: ["#06251e", "#0d7c66"],
  },
  "State Domestic": {
    icon: "🏙️",
    tagline: "Close to the ground, close to home",
    pattern: "waves",
    gradient: ["#0a241a", "#2e7d5b"],
  },
  International: {
    icon: "🌍",
    tagline: "Signals across every border",
    pattern: "globe",
    gradient: ["#101a33", "#394f7d"],
  },
  "Business & Finance": {
    icon: "📈",
    tagline: "Follow the money, spot the momentum",
    pattern: "bars",
    gradient: ["#291a05", "#a16207"],
  },
  "Stocks & Markets": {
    icon: "💹",
    tagline: "Equities, yields, central banks & institutional money flows",
    pattern: "bars",
    gradient: ["#042624", "#0f766e"],
  },
  "Commodities & Trade": {
    icon: "🛢️",
    tagline: "Gold, oil, critical minerals & physical trade corridors",
    pattern: "stripes",
    gradient: ["#2b1605", "#b45309"],
  },
  "Data & Analytics": {
    icon: "📊",
    tagline: "Empirical numbers, benchmarks & macro telemetry",
    pattern: "bars",
    gradient: ["#062038", "#0284c7"],
  },
  "Jobs & Careers": {
    icon: "💼",
    tagline: "Hiring surges, remote roles, wages & labor shifts",
    pattern: "grid",
    gradient: ["#05291c", "#059669"],
  },
  "Business Opportunities": {
    icon: "🔑",
    tagline: "Market wedges, SBA grants, procurement & new ventures",
    pattern: "pulse",
    gradient: ["#2d1a04", "#d97706"],
  },
  "Demographics & Migration": {
    icon: "🌐",
    tagline: "Human population dynamics, immigration & talent flows",
    pattern: "globe",
    gradient: ["#2c0f06", "#9a3412"],
  },
  "Motivation & Mindset": {
    icon: "🧭",
    tagline: "High-agency execution, decision models & human dynamics",
    pattern: "waves",
    gradient: ["#33071d", "#be185d"],
  },
  "Religion & Culture": {
    icon: "🕊️",
    tagline: "World religions, sacred events, pilgrimages & community traditions",
    pattern: "globe",
    gradient: ["#241047", "#7c3aed"],
  },
  "Cosmos & Discoveries": {
    icon: "🌌",
    tagline: "Stars, galaxies, exoplanets, observatories & natural breakthroughs",
    pattern: "pulse",
    gradient: ["#09183d", "#1d4ed8"],
  },
  "Fraud & User Safety": {
    icon: "🚨",
    tagline: "Cybercrime, scam defense, identity protection & consumer recalls",
    pattern: "circuit",
    gradient: ["#38090c", "#dc2626"],
  },
  "Insurance & Industries": {
    icon: "🏭",
    tagline: "Insurance risk, supply chains, manufacturing, retail & housing",
    pattern: "grid",
    gradient: ["#062925", "#0f766e"],
  },
  "Consumer Tech": {
    icon: "📱",
    tagline: "What people buy, wear, and scroll",
    pattern: "dots",
    gradient: ["#2b1206", "#c2410c"],
  },
  "Biotech & Health": {
    icon: "🧬",
    tagline: "The code of life, decoded",
    pattern: "helix",
    gradient: ["#33071d", "#db2777"],
  },
  "Climate & Energy": {
    icon: "🌱",
    tagline: "The transition, in real time",
    pattern: "waves",
    gradient: ["#04211f", "#0d9488"],
  },
  Space: {
    icon: "🚀",
    tagline: "The final frontier, filed daily",
    pattern: "scene3d",
    scene3d: "space",
    gradient: ["#04060f", "#0891b2"],
  },
  Research: {
    icon: "🔬",
    tagline: "Peer-reviewed signal, preprint speed",
    pattern: "molecules",
    gradient: ["#171b21", "#64748b"],
  },
  Other: {
    icon: "📦",
    tagline: "Signals that defy a folder",
    pattern: "dots",
    gradient: ["#1c222b", "#758093"],
  },
};

export function themeFor(category: NewsCategory): CategoryTheme {
  return CATEGORY_THEMES[category] ?? CATEGORY_THEMES.Other;
}

/** Slug for /category/{slug} routes ("US Domestic" → "us-domestic"). */
export function categorySlug(id: NewsCategory): string {
  return id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function categoryFromSlug(
  slug: string,
  all: NewsCategory[],
): NewsCategory | undefined {
  return all.find((c) => categorySlug(c) === slug);
}

/** Tailwind-ready linear-gradient for a theme. */
export function themeGradient(category: NewsCategory): string {
  const [from, to] = themeFor(category).gradient;
  return `linear-gradient(135deg, ${from} 0%, ${to} 100%)`;
}

/** Re-export for convenience in client components. */
export { categoryColor };
