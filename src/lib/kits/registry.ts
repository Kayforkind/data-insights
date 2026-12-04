import { PAKISTAN_DRAMA_KIT } from "./pakistanDramaKit";
import type { ExecutionKit, UpcomingKitPreview } from "./types";

const LIVE_KITS: readonly ExecutionKit[] = [PAKISTAN_DRAMA_KIT];

export function listExecutionKits(): readonly ExecutionKit[] {
  return LIVE_KITS;
}

export function getExecutionKit(slug: string): ExecutionKit | undefined {
  const clean = slug.trim().toLowerCase();
  return LIVE_KITS.find((k) => k.slug === clean);
}

/**
 * Upcoming deep Execution Kits queued for the v2 Open-Internet Adversarial
 * Synthesizer (honestly badged as "In Synthesis Queue" — never mocked).
 */
export const UPCOMING_KIT_QUEUE: readonly UpcomingKitPreview[] = [
  {
    slug: "vp-engineering-90-day-ai-turnaround",
    title: "VP Engineering First-90-Days & AI Org Turnaround Kit",
    sector: "Executive Leadership & Engineering Ops",
    jurisdiction: "US / EU / Global SaaS",
    targetPriceUsd: 19,
    standaloneValueUsd: 120,
    summary:
      "Insider boardroom frameworks from 20+ CTO/VP Eng post-mortems challenged against live DORA, compensation, and cloud FinOps benchmarks.",
    plannedDeliverables: [
      "Engineering Budget & AI ROI Excel Model (.xlsx)",
      "90-Day Board Deck + Re-Org Risk Matrix",
      "Executive Offer & Severance Redline Pack",
      "Drop-In CTO Advisor SKILL.md + Eval JSONL",
    ],
  },
  {
    slug: "us-independent-clinic-prior-auth-margins",
    title: "US Independent Specialty Clinic & Prior-Auth Margin Kit",
    sector: "Healthcare Operations & Insurance",
    jurisdiction: "United States (CMS / Commercial Payers)",
    targetPriceUsd: 19,
    standaloneValueUsd: 135,
    summary:
      "Real clinic unit economics, CPT denial traps, payer reimbursement lag curves, and HIPAA/billing vendor directories grounded in CMS fee schedules.",
    plannedDeliverables: [
      "Payer-Mix & Days-in-AR Cash-Trough .xlsx",
      "Top 12 Payer Denial Redlines & Appeal Templates",
      "Verified Billing/EHR/Credentialing Directory",
      "Clean-Room Healthcare Ops AI Evals (.jsonl)",
    ],
  },
  {
    slug: "cross-border-private-label-tariff-kit",
    title: "Cross-Border Private-Label Supply Chain & Tariff Arbitrage Kit",
    sector: "Manufacturing, E-Commerce & Trade",
    jurisdiction: "US / GCC / South & Southeast Asia Sourcing",
    targetPriceUsd: 19,
    standaloneValueUsd: 125,
    summary:
      "Landed-cost & HTS tariff simulator, factory QC contract shields, freight-forwarder directories, and working-capital inventory calculators.",
    plannedDeliverables: [
      "Landed-Cost, Tariff & MOQ Cash Simulator (.xlsx)",
      "Factory Quality-Defects & Escrow Clause Pack",
      "Customs, Testing Lab & Freight Directory",
      "Supply-Chain Advisor SKILL.md + Eval JSONL",
    ],
  },
];
