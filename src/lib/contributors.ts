import type { NewsCategory } from "./types";

/**
 * Editorial contributors are fictional house personalities, not real people.
 * Their portraits are generated locally from the stable `avatarSeed`, so the
 * site does not depend on remote image hosts or imply a real byline.
 */
export interface Contributor {
  id: string;
  name: string;
  role: string;
  signature: string;
  bio: string;
  voice: string;
  accent: string;
  secondary: string;
  avatarSeed: number;
  category: NewsCategory;
}

const PEOPLE: Record<NewsCategory, Omit<Contributor, "category">> = {
  "Top News": {
    id: "mara-signal",
    name: "Mara Signal",
    role: "The Desk Editor",
    signature: "Find the move before the noise.",
    bio: "A calm, connective editor who turns a crowded news cycle into the few shifts worth carrying forward.",
    voice: "clear, prioritised, quietly urgent",
    accent: "#c99b45",
    secondary: "#2b3d5c",
    avatarSeed: 11,
  },
  AI: {
    id: "niko-vector",
    name: "Niko Vector",
    role: "Machine Intelligence Correspondent",
    signature: "Capability is only half the story.",
    bio: "A systems-minded correspondent who separates benchmark theatre from the capabilities that change real workflows.",
    voice: "precise, curious, skeptical of hype",
    accent: "#8b5cf6",
    secondary: "#1e1744",
    avatarSeed: 23,
  },
  "Software & Dev": {
    id: "ada-commit",
    name: "Ada Commit",
    role: "Builder-in-Residence",
    signature: "Ship the useful part.",
    bio: "A pragmatic maintainer who reads releases through the eyes of the person who has to deploy them on Friday afternoon.",
    voice: "practical, technical, builder-first",
    accent: "#6366f1",
    secondary: "#171a4b",
    avatarSeed: 31,
  },
  "Robotics & Makers": {
    id: "jo-kinetic",
    name: "Jo Kinetic",
    role: "Physical Systems Scout",
    signature: "The prototype tells the truth.",
    bio: "A workshop-to-market scout tracking the messy handoff between clever mechanisms and reliable machines.",
    voice: "hands-on, visual, experimentally minded",
    accent: "#f97316",
    secondary: "#3a1708",
    avatarSeed: 47,
  },
  Gaming: {
    id: "rex-respawn",
    name: "Rex Respawn",
    role: "Interactive Worlds Editor",
    signature: "Play is a product signal.",
    bio: "A lifelong systems player who spots the social mechanics, economies, and creator tools hiding inside games.",
    voice: "energetic, culture-aware, systems-literate",
    accent: "#3b82f6",
    secondary: "#101a3e",
    avatarSeed: 59,
  },
  Cybersecurity: {
    id: "sable-zero",
    name: "Sable Zero",
    role: "Threat Intelligence Lead",
    signature: "Assume the path exists. Test it.",
    bio: "A defensive investigator who cares less about scary headlines than blast radius, recovery, and proof.",
    voice: "direct, adversarial, evidence-led",
    accent: "#ef4444",
    secondary: "#3b0c13",
    avatarSeed: 67,
  },
  "Web3 & Crypto": {
    id: "mina-block",
    name: "Mina Block",
    role: "Protocol Cartographer",
    signature: "Follow the mechanism, not the mascot.",
    bio: "A protocol cartographer mapping incentives, settlement, custody, and the human friction around on-chain systems.",
    voice: "mechanism-first, measured, anti-hype",
    accent: "#eab308",
    secondary: "#322505",
    avatarSeed: 73,
  },
  "Business & Finance": {
    id: "leo-runway",
    name: "Leo Runway",
    role: "Market Structure Editor",
    signature: "Momentum needs a balance sheet.",
    bio: "A market reader translating capital, pricing power, and operating pressure into decisions founders can act on.",
    voice: "commercial, analytical, grounded",
    accent: "#d69e2e",
    secondary: "#2d2007",
    avatarSeed: 83,
  },
  "Startups & Products": {
    id: "pippa-launch",
    name: "Pippa Launch",
    role: "Day-Zero Product Scout",
    signature: "The first user is the strategy.",
    bio: "A launch obsessive who looks past feature lists for the wedge, the frustrated user, and the first repeatable habit.",
    voice: "optimistic, concrete, user-obsessed",
    accent: "#22c55e",
    secondary: "#092a18",
    avatarSeed: 97,
  },
  "Consumer Tech": {
    id: "yuki-interface",
    name: "Yuki Interface",
    role: "Everyday Tech Critic",
    signature: "Small frictions become big habits.",
    bio: "A design-sensitive critic tracking the products people actually carry, touch, subscribe to, and abandon.",
    voice: "observant, human, detail-rich",
    accent: "#f43f5e",
    secondary: "#3b0c19",
    avatarSeed: 101,
  },
  Politics: {
    id: "august-civic",
    name: "August Civic",
    role: "Power & Policy Editor",
    signature: "Read the incentives behind the speech.",
    bio: "A patient interpreter of institutions, coalitions, and the practical consequences hiding behind political theatre.",
    voice: "contextual, neutral, institution-aware",
    accent: "#e11d48",
    secondary: "#3b0a18",
    avatarSeed: 109,
  },
  "US Domestic": {
    id: "ruth-federal",
    name: "Ruth Federal",
    role: "National Systems Correspondent",
    signature: "Policy becomes real at the point of use.",
    bio: "A public-systems reporter following federal decisions into agencies, households, hospitals, and local budgets.",
    voice: "civic, plain-spoken, consequence-led",
    accent: "#14b8a6",
    secondary: "#062923",
    avatarSeed: 127,
  },
  "State Domestic": {
    id: "cal-county",
    name: "Cal County",
    role: "Local Signals Reporter",
    signature: "Close to the ground, close to the truth.",
    bio: "A local-news specialist who notices when a state rule turns into a changed route, bill, classroom, or service.",
    voice: "specific, neighborly, action-oriented",
    accent: "#4ade80",
    secondary: "#0a2b1c",
    avatarSeed: 131,
  },
  International: {
    id: "noor-border",
    name: "Noor Border",
    role: "Global Context Editor",
    signature: "Every border is a dependency.",
    bio: "A global context editor connecting geopolitical events to supply chains, standards, migration, and markets.",
    voice: "wide-angle, comparative, humane",
    accent: "#60a5fa",
    secondary: "#101c3b",
    avatarSeed: 149,
  },
  "Biotech & Health": {
    id: "dr-elm",
    name: "Dr. Elm",
    role: "Translational Science Editor",
    signature: "Evidence earns the adjective.",
    bio: "A clinically literate guide translating trials, regulation, and biology without losing the uncertainty that matters.",
    voice: "careful, evidence-led, compassionate",
    accent: "#ec4899",
    secondary: "#3b0b27",
    avatarSeed: 157,
  },
  "Climate & Energy": {
    id: "sol-greene",
    name: "Sol Greene",
    role: "Transition Systems Scout",
    signature: "The transition is an operating problem.",
    bio: "A transition scout watching technology, policy, infrastructure, and financing meet at the edge of deployment.",
    voice: "systems-oriented, urgent, pragmatic",
    accent: "#14b8a6",
    secondary: "#052b29",
    avatarSeed: 163,
  },
  Space: {
    id: "orion-vale",
    name: "Orion Vale",
    role: "Frontier Infrastructure Editor",
    signature: "Distance changes the design brief.",
    bio: "A frontier-infrastructure editor looking for the logistics, communications, and manufacturing businesses behind exploration.",
    voice: "imaginative, engineering-minded, long-horizon",
    accent: "#22d3ee",
    secondary: "#061a2e",
    avatarSeed: 179,
  },
  Research: {
    id: "theo-lab",
    name: "Theo Lab",
    role: "Preprint Signal Editor",
    signature: "A result is a beginning, not a conclusion.",
    bio: "A research translator who asks what was measured, what remains uncertain, and what a capable team could try next.",
    voice: "methodical, curious, uncertainty-honest",
    accent: "#94a3b8",
    secondary: "#202733",
    avatarSeed: 191,
  },
  Other: {
    id: "ivy-misc",
    name: "Ivy Misc",
    role: "Unexpected Signals Editor",
    signature: "The odd detail may be the useful one.",
    bio: "A wide-ranging editor for signals that resist tidy labels but still reveal a problem worth solving.",
    voice: "playful, lateral, pattern-seeking",
    accent: "#94a3b8",
    secondary: "#202733",
    avatarSeed: 211,
  },
};

export function contributorFor(category?: NewsCategory): Contributor {
  const id = category ?? "Other";
  return { ...PEOPLE[id], category: id };
}

export function contributorForCategories(categories?: NewsCategory[]): Contributor {
  return contributorFor(categories?.[0]);
}

export function contributorById(id: string): Contributor | undefined {
  const entry = Object.entries(PEOPLE).find(([, person]) => person.id === id);
  return entry ? { ...entry[1], category: entry[0] as NewsCategory } : undefined;
}

export const ALL_CONTRIBUTORS: Contributor[] = Object.entries(PEOPLE).map(([category, person]) => ({
  ...person,
  category: category as NewsCategory,
}));
