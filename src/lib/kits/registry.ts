import { PAKISTAN_DRAMA_KIT } from "./pakistanDramaKit";
import { VP_ENGINEERING_KIT } from "./catalog/vpEngineeringKit";
import { US_SPECIALTY_CLINIC_KIT } from "./catalog/usSpecialtyClinicKit";
import { CROSS_BORDER_TARIFF_KIT } from "./catalog/crossBorderTariffKit";
import { B2B_AI_AGENT_SAAS_KIT } from "./catalog/b2bAiAgentSaasKit";
import { UAE_FREEZONE_TAX_KIT } from "./catalog/uaeFreeZoneTaxKit";
import type { ExecutionKit, UpcomingKitPreview } from "./types";

const LIVE_KITS: readonly ExecutionKit[] = [
  PAKISTAN_DRAMA_KIT,
  VP_ENGINEERING_KIT,
  US_SPECIALTY_CLINIC_KIT,
  CROSS_BORDER_TARIFF_KIT,
  B2B_AI_AGENT_SAAS_KIT,
  UAE_FREEZONE_TAX_KIT,
];

export function listExecutionKits(): readonly ExecutionKit[] {
  return LIVE_KITS;
}

export function getExecutionKit(slug: string): ExecutionKit | undefined {
  const clean = slug.trim().toLowerCase();
  return LIVE_KITS.find((k) => k.slug === clean);
}

/**
 * Batch #2 planned Execution Operating Kits — paused pending Salar's review
 * and explicit go-ahead after inspecting Flagship #1 + Batch #1 (6 live kits).
 */
export const UPCOMING_KIT_QUEUE: readonly UpcomingKitPreview[] = [
  {
    slug: "youtube-multi-channel-faceless-studio-kit",
    title: "Multi-Channel YouTube & Faceless Media Studio Economics Kit",
    sector: "Creator Economy & Digital Media Ops",
    jurisdiction: "US / Global AdSense & Sponsorship Markets",
    targetPriceUsd: 19,
    standaloneValueUsd: 125,
    summary:
      "Multi-channel RPM/CPM geo-arbitrage, Shorts vs long-form payback math, C2PA/synthetic disclosure compliance, contractor redlines, and studio cash-flow modeling.",
    plannedDeliverables: [
      "Multi-Channel Production & RPM Payback .xlsx",
      "Verified MCN, Sponsor, Tool & Licensing Directory",
      "Scriptwriter / Editor Work-for-Hire & IP Redlines",
      "Creator Studio Advisor SKILL.md + 16 Eval JSONL",
    ],
  },
  {
    slug: "us-hvac-home-services-rollup-cashflow-kit",
    title: "US Boutique HVAC & Home-Services Acquisition & Dispatch Margin Kit",
    sector: "Main Street SMB & Rollup Operations",
    jurisdiction: "United States (SBA 7(a) / State Licensing)",
    targetPriceUsd: 19,
    standaloneValueUsd: 135,
    summary:
      "SBA 7(a) debt-service coverage ratios, technician billable-hour utilization, seasonal cash troughs, maintenance-membership retention, and seller-note redlines.",
    plannedDeliverables: [
      "SBA 7(a) Acquisition & Seasonal Cash-Trough .xlsx",
      "ServiceTitan/Dispatch, OEM & SBA Lender Directory",
      "APA Working-Capital Peg & Non-Compete Redlines",
      "SMB Operator Advisor SKILL.md + 16 Eval JSONL",
    ],
  },
  {
    slug: "eu-ai-act-gdpr-enterprise-launch-kit",
    title: "EU AI Act, GDPR & Sovereign Cloud Enterprise Entry Kit",
    sector: "Regulatory Compliance & European SaaS GTM",
    jurisdiction: "European Union (EU AI Act / GDPR / DORA)",
    targetPriceUsd: 19,
    standaloneValueUsd: 130,
    summary:
      "High-risk AI classification matrix, sovereign EU data-residency hosting math, SCC/DPA procurement blockers, works-council friction, and EU enterprise launch roadmap.",
    plannedDeliverables: [
      "EU Expansion Cost, Residency & Penalty Risk .xlsx",
      "Verified EU Regulators, DPAs & Sovereign Clouds",
      "GDPR Article 28 DPA & AI Act Transparency Redlines",
      "EU Compliance Advisor SKILL.md + 16 Eval JSONL",
    ],
  },
  {
    slug: "india-gcc-saas-offshore-rnd-kit",
    title: "Bengaluru / Hyderabad Global Capability Center (GCC) & Transfer-Pricing Kit",
    sector: "Global Engineering Hubs & Cross-Border R&D",
    jurisdiction: "India (SEZ / STPI / Transfer Pricing) + US Parent",
    targetPriceUsd: 19,
    standaloneValueUsd: 130,
    summary:
      "EOR vs captive subsidiary break-even headcount math, India cost-plus safe-harbor transfer pricing (17%–18%), IP assignment deeds, attrition buffers, and GCC launch timeline.",
    plannedDeliverables: [
      "EOR vs Captive GCC Break-Even & Tax Model .xlsx",
      "Verified STPI, EOR, Legal & Tech-Park Directory",
      "Cross-Border IP Assignment & Safe-Harbor Redlines",
      "Global R&D Hub Advisor SKILL.md + 16 Eval JSONL",
    ],
  },
  {
    slug: "kdp-direct-publishing-audiobook-royalty-kit",
    title: "Multi-Format Publishing, ACX Audiobook & Direct-to-Reader Funnel Kit",
    sector: "Independent Publishing & Digital IP",
    jurisdiction: "US / UK / Global Retail & Direct Commerce",
    targetPriceUsd: 19,
    standaloneValueUsd: 120,
    summary:
      "KDP 35%/70% delivery-fee & paperback print-cost math, ACX exclusive vs wide royalty tradeoffs, Amazon Ads ACOS break-even, and Shopify direct-edition margin capture.",
    plannedDeliverables: [
      "Multi-Format Royalty & Ad-Payback Simulator .xlsx",
      "Verified Print, Audio, ISBN & Distribution Directory",
      "Narrator, Cover-Rights & Licensing Redlines",
      "Publishing Economics SKILL.md + 16 Eval JSONL",
    ],
  },
];
