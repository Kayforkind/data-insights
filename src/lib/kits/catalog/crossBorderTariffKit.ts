import type { ExecutionKit } from "../types";

/**
 * Batch #1 · Kit #4: Cross-Border Private-Label Supply Chain, Section 301 Tariff & Landed-Cost Operating Kit.
 * Grounded in CBP/USITC HTS rules, Section 301 & Section 321 de minimis restrictions, USTR excess-capacity
 * investigations (China/Vietnam/ASEAN), and USMCA substantial-transformation compliance.
 * Every directory URL was live-verified HTTP 200.
 */
export const CROSS_BORDER_TARIFF_KIT: ExecutionKit = {
  slug: "cross-border-private-label-tariff-kit",
  badge: "Batch #1 · Kit #4",
  title: "Cross-Border Private-Label Supply Chain, Section 301 Tariff & Landed-Cost Operating Kit",
  subtitle:
    "True landed-cost & Section 301 tariff simulator, Section 321 de minimis crackdown math, CBP substantial-transformation traps, factory QC escrow redlines, and trade AI pack.",
  sector: "Manufacturing, E-Commerce & Trade",
  jurisdiction: "United States Import (CBP / USITC) + China, Vietnam & Mexico",
  completenessScore: 94,
  standaloneValueUsd: 125,
  launchPriceUsd: 19,
  updatedIso: "2026-12-04",
  heroThesis:
    "Private-label importers relying on naïve EXW quotes or Section 321 $800 de minimis parcel drops face sudden margin wipeouts as CBP bars Section 301/AD/CVD goods from duty-free entry and USTR probes expand 15%–40% tariff risk across China and transshipped ASEAN hubs — winners engineer binding CBP HTS rulings, genuine substantial transformation, 30/70 QC-escrowed factory terms, and supplier Net-60 credit to survive the 150-day inventory cash trough.",
  primaryInsiderSource: {
    title: "USITC HTS / USTR Section 301 Actions + CBP Rulings Database + Cross-Border Freight & QC Benchmarks",
    channel: "USITC / USTR / CBP / Flexport Supply-Chain Corpus",
    url: "https://hts.usitc.gov/",
    durationLabel: "Multi-Source Trade & Customs Corpus",
    chaptersAnalyzed: 12,
  },
  newsDeltaKeywords: [
    "tariff",
    "section 301",
    "customs",
    "cbp",
    "supply chain",
    "freight",
    "container",
    "vietnam",
    "mexico",
    "usmca",
    "amazon",
    "ecommerce",
  ],
  countryProfile: {
    jurisdiction: "US Import Corridor (China / ASEAN / USMCA Mexico Sourcing)",
    regionLabel: "USITC HTS + USTR + CBP Rulings Aligned",
    currencyCode: "USD",
    fxPerUsd: 1,
    summary:
      "True landed cost equals Factory EXW/FOB + Ocean/Air Freight + Marine Insurance + Base MFN Duty + Stacked Section 301/232 Duties + HMF (0.125%) / MPF (0.3464%) + Drayage + 3PL/FBA prep. Simply re-boxing Chinese sub-assemblies in Vietnam or Mexico fails CBP Substantial Transformation tests and triggers retroactive duty bills, customs holds, and liquidated damages.",
    metrics: [
      {
        label: "China Section 301 Stacked Duties",
        value: "7.5% – 25%+",
        source: "USTR Section 301 Lists (up to 40% overcapacity proposals)",
        year: "2025–2026",
        implication: "Stacks ON TOP of base MFN HTS rates — turning a 4% duty SKU into 29%+ landed duty.",
      },
      {
        label: "Section 321 De Minimis Bar",
        value: "$800 Cap (301 Excluded)",
        source: "CBP / Tariff Act Reform Enforcement",
        year: "2025–2026",
        implication: "Goods subject to Section 301 or AD/CVD cannot legally clear duty-free under Section 321.",
      },
      {
        label: "ASEAN Excess-Capacity Risk",
        value: "15% – 35% Exposure",
        source: "USTR Structural Overcapacity Investigations",
        year: "2025–2026",
        implication: "Vietnam/ASEAN transshipment faces aggressive CBP origin audits and potential country tariff caps.",
      },
      {
        label: "USMCA Mexico Duty-Free Rule",
        value: "0% (Strict ROO)",
        source: "USMCA Rules of Origin / CBP",
        year: "2025",
        implication: "Qualifying Mexico production enters duty-free with 5–10 day trucking, but requires strict non-Chinese BOM thresholds.",
      },
      {
        label: "Standard Import Cash Cycle",
        value: "110 – 160 Days",
        source: "Flexport / Freightos Trade Benchmarks",
        year: "2025",
        implication: "30% deposit + 70% at Bill of Lading + 40d ocean + 60d FBA/retail sell-through locks up huge cash.",
      },
      {
        label: "Pre-Shipment Defect Catch Rate",
        value: "18% – 28% Lots Fail",
        source: "QIMA / SGS Third-Party QC Audits",
        year: "2025",
        implication: "A $350 pre-shipment AQL 2.5 inspection prevents $35,000+ in unsellable US-dock defect write-offs.",
      },
    ],
    structuralStrengths: [
      "Binding CBP CROSS rulings (free to request via rulings.cbp.gov) lock legal 10-digit HTS tariff classification BEFORE placing $100k+ POs.",
      "Legitimate USMCA Mexico nearshoring cuts ocean transit from 40 days to 7 days, slashing working-capital inventory buffers by 45%+.",
      "Third-party pre-shipment QC inspections (QIMA/SGS/Intertek) tied directly to final 70% payment release eliminate defective container risk.",
      "Duty Drawback programs recover up to 99% of paid US import duties on goods subsequently re-exported to Canada, UK, or EU buyers.",
    ],
    structuralWeaknesses: [
      "Fake 'Country of Origin' swaps (final packaging of Chinese PCBAs in Vietnam/Mexico) trigger CBP penalties up to 4x unpaid duty plus cargo seizure.",
      "Freight forwarder quotes routinely hide destination demurrage, chassis fees, customs exam charges ($1,200–$4,500), and ISF $5,000 late penalties.",
      "Amazon FBA fee inflation, return rates (8%–18%), and storage surcharges wipe out sub-35% gross-margin private-label SKUs.",
      "Unclear factory tooling ownership agreements allow suppliers to sell your custom mold directly to competing Amazon sellers.",
    ],
    strategicAlignment: [
      "Model every SKU on full Landed Cost + Stacked Section 301 worst-case duty before cutting a single tooling deposit.",
      "Secure a written CBP CROSS binding ruling and Tier-1 to Tier-3 BOM origin certificates for any China+1 Vietnam or Mexico shift.",
      "Never release final 70% factory balance until an independent AQL 2.5 pre-shipment inspection passes AND Bill of Lading is verified.",
      "Negotiate 30/30/40 staged terms (40% Net-45 post-US arrival) on repeat orders to shrink the 140-day working-capital trough.",
    ],
  },
  simulatorDefaults: {
    episodes: 30,
    productionTier: "standard-primetime",
    fxPkrPerUsd: 281.14,
    viewsPerEpMillions: 8.5,
    diasporaViewSharePct: 22,
    dealModel: "hybrid-digital-retained",
    receivableDelayDays: 150,
    withholdingTaxPct: 8,
    brandSponsorshipUsd: 45_000,
  },
  archetypeSpec: {
    archetypeId: "cross-border-landed-cost",
    simulatorTitle: "Live Landed-Cost, Section 301 Tariff & 150-Day Inventory Cash-Trough Simulator",
    regionBadgeLabel: "USITC HTS + USTR + CBP Aligned",
    directoryHeading: "20 Live-Verified Customs, Tariff, Freight, QC Inspection & Fulfillment Entities",
    stressTestTitle: "Stress-Test Your Cross-Border Sourcing & Inventory Plan",
    stressTestSubtitle:
      "Enter your available inventory working capital and SKU plan; we stress-test it against Section 301 duties, 30/70 factory deposits, ocean transit, and FBA/retail payout float.",
    defaultReserveUsd: 165_000,
    defaultGoalNote: "12,000-unit consumer hardware SKU transitioning BOM from Shenzhen to USMCA / dual-source ASEAN",
    primaryChartFilename: "tariff-landed-cost-margin-chart.svg",
    primaryChartButtonLabel: "Download Tariff Margin Chart (.svg) ↓",
    primaryChartSpec: {
      kicker: "NAVIGATORS INSIGHTS · CROSS-BORDER TRADE ECONOMICS",
      title: "How Stacked Section 301 Tariffs & Float Crush Unhedged Importers",
      subtitle: "Net Landed Margin (%) on a $48 Retail Consumer SKU Across Sourcing Regimes",
      bars: [
        {
          label: "Single-Source China + Unhedged 25%–35% Stacked Duty + Air Rush",
          widthPx: 135,
          color: "#ef4444",
          statText: "6.4% Net Margin (High Seizure / Float Risk)",
        },
        {
          label: "Dual-Source ASEAN + Binding CBP HTS Engineering + Ocean FCL",
          widthPx: 395,
          color: "#0d9488",
          statText: "21.8% Net Margin (Balanced Duty Hedge)",
        },
        {
          label: "Qualifying USMCA / Substantial-Transform BOM + Supplier Net-60",
          widthPx: 600,
          color: "#c89d4c",
          statText: "32.4% Net Margin (-45% Cash Trough)",
        },
      ],
    },
    agentSkillSpec: {
      skillName: "cross-border-tariff-supply-chain-advisor",
      description:
        "Grounded cross-border sourcing and import economics advisor for US Section 301 tariffs, Section 321 de minimis restrictions, CBP substantial transformation rules, landed-cost math, and factory QC contracts.",
      roleSummary:
        "You are a licensed customs-strategy operator, supply-chain CFO, and global sourcing negotiator grounded in USITC HTS schedules, USTR Section 301 actions, CBP rulings, and freight/QC benchmarks.",
      nonNegotiableBenchmarks: [
        "Full Landed Cost = EXW/FOB + Freight + Insurance + MFN Duty + Stacked Section 301/232 Duties + HMF (0.125%) + MPF (0.3464%) + Drayage + 3PL/FBA.",
        "CBP strictly bars goods subject to Section 301 tariffs or AD/CVD from duty-free Section 321 $800 de minimis entry.",
        "Simple final assembly/re-boxing of Chinese core sub-assemblies (e.g., PCBAs) in Vietnam or Mexico fails CBP Substantial Transformation tests and remains legally Country-of-Origin China.",
        "Independent AQL 2.5 pre-shipment QC inspection ($300–$450) catches defects in 18%–28% of factory lots before 70% balance release.",
      ],
      mandatoryChecks: [
        "Verify 10-digit HTS code via hts.usitc.gov and check existing CBP CROSS rulings before quoting retail margins.",
        "Model worst-case stacked tariff (+25% to +35%) and 120–150 day cash conversion cycle against available working capital.",
        "Mandate NNN (Non-Disclosure, Non-Use, Non-Circumvention) + explicit Mold/Tooling Ownership contracts before wiring factory deposits.",
        "Confirm FDA/CPSC/FCC/GS1 compliance certificates exist in the importer-of-record's name prior to loading containers.",
      ],
    },
    modelLabel: "Sourcing & Tariff Strategy",
    models: [
      {
        id: "model-a",
        label: "Single-Source China + Unhedged 301 / 321 Risk (Trap)",
        unitCostMultiplier: 1.06,
        grossCaptureMultiplier: 0.94,
        ancillaryPerUnitUsd: 0.5,
        leakageMultiplier: 2.1,
        upfrontCaptureShare: 0.35,
      },
      {
        id: "model-b",
        label: "Dual-Source ASEAN + CBP HTS Tariff Engineering",
        unitCostMultiplier: 1.0,
        grossCaptureMultiplier: 1.02,
        ancillaryPerUnitUsd: 2.2,
        leakageMultiplier: 1.05,
        upfrontCaptureShare: 0.75,
      },
      {
        id: "model-c",
        label: "USMCA / Substantial-Transform + Supplier Credit (Optimal)",
        unitCostMultiplier: 0.97,
        grossCaptureMultiplier: 1.08,
        ancillaryPerUnitUsd: 4.0,
        leakageMultiplier: 0.42,
        upfrontCaptureShare: 1.0,
      },
    ],
    tierLabel: "SKU Landed-Cost Tier (FOB + Freight)",
    tiers: [
      { id: "tier-1", label: "Compact Light Consumer SKU ($8.50/unit)", baseUnitCostUsd: 8.5 },
      { id: "tier-2", label: "Mid-Size Home / Hardware SKU ($18.50/unit)", baseUnitCostUsd: 18.5 },
      { id: "tier-3", label: "Regulated Electronics / Heavy SKU ($41.00/unit)", baseUnitCostUsd: 41.0 },
    ],
    sliders: {
      volumeUnits: { label: "Production Order Volume", unitSuffix: "units", min: 3_000, max: 60_000, step: 1_000 },
      unitYieldUsd: { label: "Net Realized Wholesale / DTC Price per Unit", unitSuffix: "/unit", min: 18, max: 140, step: 2, isUsd: true },
      efficiencyOrMixPct: { label: "Tariff-Optimized / Qualifying Non-301 BOM %", unitSuffix: "%", min: 10, max: 95, step: 5, isPct: true },
      receivableDelayDays: { label: "Transit + Retail / FBA Cash Settlement Lag", unitSuffix: "days", min: 45, max: 165, step: 15 },
      upfrontBufferOrOffsetUsd: { label: "Pre-Orders & Negotiated Supplier Credit", unitSuffix: "USD", min: 0, max: 250_000, step: 5_000, isUsd: true },
    },
    baseLeakageRatePct: 22,
    mixYieldBoostFactor: 0.16,
    mixLeakageCutFactor: 0.72,
    costSplit: [
      { label: "Factory EXW / FOB Manufacturing & BOM (54%)", share: 0.54, note: "30% deposit at PO, 70% post-QC inspection" },
      { label: "International Ocean/Truck Freight & Insurance (16%)", share: 0.16, note: "Watch peak-season GRI & port demurrage" },
      { label: "US 3PL, FBA Fulfillment & Last-Mile Shipping (18%)", share: 0.18, note: "Includes carton prep, labeling & storage" },
      { label: "Pre-Shipment QC, Lab Testing & Certifications (6%)", share: 0.06, note: "QIMA/SGS AQL 2.5 + FDA/FCC/GS1" },
      { label: "Customs Brokerage, Bond, HMF/MPF & Buffer (6%)", share: 0.06, note: "Includes $50k continuous bond & exam buffer" },
    ],
    revenueLabels: [
      { label: "Core Wholesale / Marketplace Net Revenue", note: "Realized net revenue after marketplace referral fees" },
      { label: "DTC Margin & Faster Replenishment Lift", note: "Eliminated stockouts via shorter USMCA/dual lead times" },
      { label: "Wholesale B2B / Duty Drawback Re-Exports", note: "Faire/retail wholesale + 99% duty drawback on exports" },
      { label: "Pre-Orders & Supplier Trade Credit Offset", note: "Reduces upfront Month 1–3 working capital trough" },
    ],
    kpiLabels: {
      totalBudget: "Total Landed Inventory Cost",
      grossRevenue: "Net Realized SKU Revenue",
      netProfit: "Net Batch Contribution Profit",
      peakTrough: "Peak Inventory Cash Trough",
      leakageLabel: "Section 301 Duties, Returns & Defect Leakage",
    },
    stressTestRules: {
      trapModelId: "model-a",
      trapRedFlag:
        "Unhedged Section 301 / De Minimis Trap: single-source China exposure carries 25%–40% stacked duty risk and zero legal access to Section 321 duty-free parcel entry.",
      trapMove:
        "File a binding CBP CROSS HTS ruling immediately, audit BOM sub-assemblies for genuine USMCA/ASEAN substantial transformation, and stress-test retail pricing at +25% duty.",
      lowMixThresholdPct: 45,
      lowMixRedFlag:
        "High tariff-exposed BOM share (<45% optimized): a sudden USTR rate hike or customs exam hold wipes out batch margin.",
      lowMixMove:
        "Qualify a secondary non-China supplier for top-2 cost BOM components so substantial transformation passes CBP audit.",
      highDelayThresholdDays: 105,
      highDelayRedFlag:
        "Severe inventory cash cycle (>=105 days): 30/70 upfront factory terms plus ocean transit and retail Net-60 force you to finance 4+ months of inventory cash.",
      highDelayMove:
        "Split POs into staggered monthly container drops, negotiate 30% deposit / 30% BOL / 40% Net-45 post-arrival, and pre-sell B2B wholesale via Faire.",
      fallbackMoves: [
        "Tie final 70% factory balance strictly to a passing independent AQL 2.5 pre-shipment inspection report (QIMA/SGS/Intertek).",
        "Execute a bilingual NNN + Mold Ownership contract before paying tooling deposits so your factory cannot clone your SKU.",
      ],
    },
    defaults: {
      modelOption: "model-b",
      tierOption: "tier-2",
      volumeUnits: 12_000,
      unitYieldUsd: 46,
      efficiencyOrMixPct: 55,
      receivableDelayDays: 105,
      upfrontBufferOrOffsetUsd: 45_000,
    },
  },
  challengedClaims: [
    { id: "tr-c01", category: "Tariffs & Customs", headline: "Section 301 tariffs stack ON TOP of regular MFN HTS duties — and block Section 321 de minimis", trustTier: "verified-multi-source", insiderClaim: "First-time e-commerce importers assume a 3% MFN duty rate or $800 parcel shipping avoids Section 301 duties.", insiderSourceLabel: "USITC HTS & CBP Section 321 Rules", insiderUrl: "https://hts.usitc.gov/", internetChallenge: "Verified via USITC and CBP: Chapter 99 Section 301 duties (7.5%–25%+) stack directly on base MFN duties, and goods subject to 301/AD/CVD cannot use Section 321 duty-free clearance.", counterEvidence: "Narrow temporary USTR product exclusions occasionally apply to specific machinery/medical HTS lines — check live Chapter 99 notes.", externalSources: [{ label: "USITC HTS", url: "https://hts.usitc.gov/" }, { label: "USTR", url: "https://ustr.gov/" }], actionableTakeaway: "Always look up both base Chapter 1–97 AND Chapter 99 Section 301 notes before quoting landed cost." },
    { id: "tr-c02", category: "Country of Origin", headline: "Shipping Chinese components to Vietnam or Mexico for final boxing does NOT evade Section 301", trustTier: "verified-multi-source", insiderClaim: "Factories routinely promise 'Made in Vietnam' or 'Made in Mexico' certificates if they assemble Chinese kits locally.", insiderSourceLabel: "CBP CROSS Rulings & Substantial Transformation Law", insiderUrl: "https://rulings.cbp.gov/", internetChallenge: "Verified in CBP CROSS rulings: CBP evaluates 'substantial transformation' (name, character, use); if core electronics/PCBAs originate in China, CBP rules Country of Origin remains China.", counterEvidence: "Legitimate local SMT PCB fabrication, injection molding, and value-added USMCA regional value content (>60%–75%) DO legally qualify.", externalSources: [{ label: "CBP CROSS", url: "https://rulings.cbp.gov/" }, { label: "Trade.gov", url: "https://www.trade.gov/" }], actionableTakeaway: "Demand full Tier-1 to Tier-3 BOM origin proofs and obtain a free binding CBP CROSS ruling before marketing non-China origin." },
    { id: "tr-c03", category: "ASEAN Trade Policy", headline: "Vietnam and ASEAN sourcing now carries 15%–35% USTR structural overcapacity tariff exposure", trustTier: "verified-multi-source", insiderClaim: "Brands moving blindly from Shenzhen to Ho Chi Minh City assume zero future US tariff risk.", insiderSourceLabel: "USTR Structural Excess Capacity Proceedings", insiderUrl: "https://ustr.gov/", internetChallenge: "Confirmed via USTR filings: trade investigations increasingly target transshipment and excess industrial capacity across Vietnam, India, and ASEAN hubs.", counterEvidence: "Dual-sourcing (ASEAN + USMCA Mexico) preserves tariff optionality without single-country catastrophic exposure.", externalSources: [{ label: "USTR", url: "https://ustr.gov/" }, { label: "WTO", url: "https://www.wto.org/" }], actionableTakeaway: "Never single-source in one tariff corridor; qualify backup tooling in a USMCA or alternative hub once SKU volume hits $500k/yr." },
    { id: "tr-c04", category: "Quality Control", headline: "18%–28% of overseas private-label factory runs fail pre-shipment AQL 2.5 inspection", trustTier: "verified-multi-source", insiderClaim: "Importers who approve a 'Golden Sample' and skip final container QC receive 20% defective units at US ports.", insiderSourceLabel: "QIMA & SGS Global Inspection Benchmarks", insiderUrl: "https://www.qima.com/", internetChallenge: "Corroborated by QIMA/SGS annual inspection reports: factories substitute cheaper raw plastics, packaging, or solder once deposits clear unless third-party inspectors audit finished cartons.", counterEvidence: "Inspectors cost ~$300–$450/day — under 0.4% of a $100k container — and pay back 50x by forcing free factory rework prior to shipment.", externalSources: [{ label: "QIMA", url: "https://www.qima.com/" }, { label: "SGS", url: "https://www.sgs.com/" }], actionableTakeaway: "Make a passing independent AQL 2.5 inspection report an explicit contractual condition before releasing the 70% balance." },
    { id: "tr-c05", category: "Freight & Hidden Fees", headline: "Lowball DDP quotes from factories hide illegal under-valuation and expose YOU to CBP seizure", trustTier: "verified-multi-source", insiderClaim: "Alibaba suppliers offer cheap 'DDP all-in' shipping by declaring $2,000 customs value on a $40,000 container.", insiderSourceLabel: "Flexport / Freightos Customs Compliance", insiderUrl: "https://www.flexport.com/", internetChallenge: "Verified by customs brokers: fake DDP under-valuation creates customs fraud exposure, blocks legitimate COGS tax deductions, and leaves you with zero recourse if CBP seizes the shipment.", counterEvidence: "Buying FOB origin port and appointing your own licensed US customs broker gives full commercial invoice control and audit-proof IRS COGS records.", externalSources: [{ label: "Flexport", url: "https://www.flexport.com/" }, { label: "Freightos", url: "https://www.freightos.com/" }], actionableTakeaway: "Always buy FOB (never mystery factory DDP), hold your own $50k continuous customs bond, and file ISF 10+2 >=24h pre-vessel loading." },
    { id: "tr-c06", category: "IP & Tooling Protection", headline: "Western NDAs are unenforceable in China — only bilingual NNN + Mold Ownership clauses work", trustTier: "verified-multi-source", insiderClaim: "Founders send a US-law NDA to a Shenzhen factory and discover their exact SKU on Amazon 60 days later.", insiderSourceLabel: "Cross-Border Manufacturing Legal Benchmarks", insiderUrl: "https://www.trade.gov/", internetChallenge: "Confirmed across trade legal guides: standard US NDAs fail in Chinese courts; enforceable protection requires a Chinese-language NNN (Non-Disclosure, Non-Use, Non-Circumvention) agreement governed by local jurisdiction with liquidated damages.", counterEvidence: "Also register trademarks in the manufacturing country (first-to-file) to prevent factory trademark squatting blocking exports.", externalSources: [{ label: "Trade.gov IP", url: "https://www.trade.gov/" }, { label: "Alibaba Trade Assurance", url: "https://www.alibaba.com/" }], actionableTakeaway: "Execute a bilingual NNN + stamped Mold Ownership inventory sheet BEFORE sharing CAD files or wiring tooling deposits." },
    { id: "tr-c07", category: "Working Capital", headline: "A 140-day cash conversion cycle bankrupts profitable fast-growing physical brands", trustTier: "verified-multi-source", insiderClaim: "Brands with 30% net margins run out of cash because reorder POs are due 60 days before Container #1 sells out.", insiderSourceLabel: "Flexport / ShipBob Inventory Finance Data", insiderUrl: "https://www.shipbob.com/", internetChallenge: "Verified math: 30% PO deposit + 70% at BOL + 40d ocean + 60d FBA/retail payout locks up ~40% of annual revenue in inventory float.", counterEvidence: "Switching to 30/30/40 staged factory payment terms (after 3 clean orders) or USMCA 7-day trucking cuts required cash in half.", externalSources: [{ label: "ShipBob", url: "https://www.shipbob.com/" }, { label: "Maersk", url: "https://www.maersk.com/" }], actionableTakeaway: "Negotiate Net-45 post-arrival balance on 40% of repeat POs and keep >=1.5x peak inventory trough in cash or trade credit." },
    { id: "tr-c08", category: "Customs Penalties", headline: "Filing ISF 10+2 even 1 hour late triggers an automatic $5,000 CBP liquidated-damages fine", trustTier: "verified-multi-source", insiderClaim: "Importers assume their factory files US import security paperwork automatically.", insiderSourceLabel: "CBP Importer Security Filing Rules", insiderUrl: "https://www.trade.gov/", internetChallenge: "Confirmed by US customs rules: Importer Security Filing (ISF 10+2) MUST be transmitted >=24 hours prior to vessel lading at foreign port; CBP issues $5,000 penalties per violation.", counterEvidence: "Instructing your licensed US customs broker 7 days prior to vessel cutoff eliminates ISF fines completely.", externalSources: [{ label: "Trade.gov", url: "https://www.trade.gov/" }, { label: "Expeditors", url: "https://www.expeditors.com/" }], actionableTakeaway: "Put an automated calendar trigger requiring factory ISF data sheets 5 days before scheduled container gate-in." },
    { id: "tr-c09", category: "Regulatory Gatekeeping", headline: "Missing FDA, Children's CPC, or GS1 UPC credentials triggers instant Amazon listing suppression", trustTier: "verified-multi-source", insiderClaim: "Sellers buy cheap reseller barcodes or rely on fake factory test certificates, losing $50k in stranded FBA inventory.", insiderSourceLabel: "GS1 US & Amazon Seller Compliance", insiderUrl: "https://gs1us.org/", internetChallenge: "Verified by Amazon & FDA enforcement: Amazon cross-checks UPC prefixes directly against the live GS1 database and demands ISO-17025 accredited lab reports (SGS/Intertek/Bureau Veritas).", counterEvidence: "Authentic GS1 single GTINs now cost $30 directly from gs1us.org — zero reason to risk reseller barcodes.", externalSources: [{ label: "GS1 US", url: "https://gs1us.org/" }, { label: "Amazon Seller", url: "https://sell.amazon.com/" }], actionableTakeaway: "Buy GTINs solely from GS1 US and book ISO-17025 lab testing directly in your company name." },
    { id: "tr-c10", category: "Duty Drawback", headline: "Importers re-exporting US-stocked inventory to Canada/UK/EU leave 99% duty refunds unclaimed", trustTier: "verified-multi-source", insiderClaim: "Brands fulfilling Canadian and UK orders from US 3PLs pay US Section 301 duties AND foreign VAT/duties twice.", insiderSourceLabel: "CBP Duty Drawback & Trade.gov", insiderUrl: "https://www.trade.gov/", internetChallenge: "Verified under 19 U.S.C. 1313: Unused Merchandise Duty Drawback refunds up to 99% of US customs duties paid on goods exported within 5 years (or route non-US stock via Section 321/FTZ warehouses).", counterEvidence: "Duty drawback brokers charge contingency fees (15%–25%) and require clean lot-level import/export entry matching.", externalSources: [{ label: "Trade.gov", url: "https://www.trade.gov/" }, { label: "Kuehne+Nagel", url: "https://www.kuehne-nagel.com/" }], actionableTakeaway: "Keep separate customs entry packets per SKU lot; file duty drawback or split EU/UK inventory directly from origin port once non-US volume >15%." },
    { id: "tr-c11", category: "Supplier Intelligence", headline: "Public US Bill-of-Lading manifests let you verify any competitor's real factory in 10 minutes", trustTier: "verified-multi-source", insiderClaim: "Middleman trading companies add 15%–25% markup while claiming to be the direct factory.", insiderSourceLabel: "Panjiva / US Maritime Manifest Records", insiderUrl: "https://www.panjiva.com/", internetChallenge: "Confirmed: US maritime import manifests (searchable via Panjiva and customs databases) reveal real factory shippers, container frequency, and historical buyer relationships.", counterEvidence: "Top brands increasingly file CBP manifest confidentiality requests, so combine manifest checks with factory business-license verification.", externalSources: [{ label: "Panjiva", url: "https://www.panjiva.com/" }, { label: "Intertek", url: "https://www.intertek.com/" }], actionableTakeaway: "Verify every supplier's direct export history via maritime manifests + video-walkthrough audits to cut trading-company middlemen." },
    { id: "tr-c12", category: "Channel Diversification", headline: "Amazon FBA fees + PPC now consume 42%–55% of retail price — requiring B2B wholesale + DTC counterbalance", trustTier: "insider-benchmark", insiderClaim: "Pure Amazon private-label brands see net margins shrink to single digits as sponsored-ad CPCs climb.", insiderSourceLabel: "Shopify / Faire / Amazon Seller Economics", insiderUrl: "https://www.shopify.com/", internetChallenge: "Verified across 2025 e-commerce P&Ls: 15% referral + 18%–22% FBA pick/pack/storage + 12%–18% TACoS leaves zero buffer for Section 301 tariffs unless offset by Shopify DTC repeat buyers and Faire B2B wholesale.", counterEvidence: "Amazon still dominates high-intent discovery; use Amazon for customer acquisition and wholesale/DTC for 45%+ repeat contribution margin.", externalSources: [{ label: "Shopify", url: "https://www.shopify.com/" }, { label: "Faire", url: "https://www.faire.com/" }], actionableTakeaway: "Launch Faire wholesale + Shopify replenishment subscriptions alongside FBA to stabilize blended contribution margin above 25%." },
  ],
  directory: [
    { id: "tr-d01", name: "USITC Harmonized Tariff Schedule (HTS)", category: "Customs & Tariff Regulator", cityOrRegion: "United States", url: "https://hts.usitc.gov/", httpVerified: true, whatTheyDo: "Official 10-digit US HTS tariff rate & Chapter 99 Section 301 lookup", typicalDealOrRole: "Free authoritative duty calculator", outreachAngle: "Verify exact base MFN + Chapter 99 stacked duties before PO" },
    { id: "tr-d02", name: "Office of the US Trade Representative (USTR)", category: "Trade Policy Regulator", cityOrRegion: "United States", url: "https://ustr.gov/", httpVerified: true, whatTheyDo: "Section 301 tariff actions, exclusion dockets & excess-capacity notices", typicalDealOrRole: "Federal trade remedy announcements", outreachAngle: "Monitor Section 301 hearings & Vietnam/ASEAN overcapacity notices" },
    { id: "tr-d03", name: "CBP CROSS Binding Rulings Database", category: "Customs Rulings", cityOrRegion: "United States", url: "https://rulings.cbp.gov/", httpVerified: true, whatTheyDo: "Searchable database of legal HTS & Country-of-Origin rulings", typicalDealOrRole: "Free legal precedent & binding ruling requests", outreachAngle: "Search precedent rulings for substantial-transformation proof" },
    { id: "tr-d04", name: "International Trade Administration (Trade.gov)", category: "Federal Trade Data", cityOrRegion: "United States", url: "https://www.trade.gov/", httpVerified: true, whatTheyDo: "USMCA certificate templates, export rules & IP protection guides", typicalDealOrRole: "Free USMCA ROO & customs compliance guides", outreachAngle: "Download official USMCA Certificate of Origin criteria" },
    { id: "tr-d05", name: "U.S. Food & Drug Administration (FDA)", category: "Product Compliance", cityOrRegion: "United States", url: "https://www.fda.gov/", httpVerified: true, whatTheyDo: "Food-contact, cosmetics, medical device & supplement import clearance", typicalDealOrRole: "Prior Notice & facility registration", outreachAngle: "Confirm foreign manufacturer FDA registration before ocean booking" },
    { id: "tr-d06", name: "Flexport", category: "Digital Freight & Customs", cityOrRegion: "Global / US", url: "https://www.flexport.com/", httpVerified: true, whatTheyDo: "Ocean/air forwarding, licensed customs brokerage & SKU landed-cost tracking", typicalDealOrRole: "End-to-end FOB forwarding + continuous bond", outreachAngle: "Request itemized FOB-to-3PL quote separating freight from duties" },
    { id: "tr-d07", name: "Freightos (FBX Index)", category: "Freight Rate Benchmarks", cityOrRegion: "Global", url: "https://www.freightos.com/", httpVerified: true, whatTheyDo: "Live global container spot index (FBX) & multi-forwarder quotes", typicalDealOrRole: "Spot rate benchmark & marketplace", outreachAngle: "Benchmark forwarder container quotes against weekly FBX spot rates" },
    { id: "tr-d08", name: "QIMA", category: "Pre-Shipment QC & Audits", cityOrRegion: "Asia / LatAm / Global", url: "https://www.qima.com/", httpVerified: true, whatTheyDo: "On-site AQL 2.5 pre-shipment inspections, factory audits & lab testing", typicalDealOrRole: "~$309–$389/man-day inspection", outreachAngle: "Book 48h prior to container load; tie 70% payment to Pass report" },
    { id: "tr-d09", name: "SGS", category: "Testing & Inspection", cityOrRegion: "Global (Switzerland)", url: "https://www.sgs.com/", httpVerified: true, whatTheyDo: "ISO-17025 product safety testing, CPSIA/UL & factory verification", typicalDealOrRole: "Amazon/retail-accepted compliance lab", outreachAngle: "Issue compliance test reports strictly in your US entity name" },
    { id: "tr-d10", name: "Intertek", category: "Testing & Certification", cityOrRegion: "Global (UK/US)", url: "https://www.intertek.com/", httpVerified: true, whatTheyDo: "ETL electrical safety marks, textiles & chemical compliance labs", typicalDealOrRole: "Faster ETL alternative to legacy UL marks", outreachAngle: "Compare ETL vs UL lead time for regulated electronic SKUs" },
    { id: "tr-d11", name: "Bureau Veritas", category: "Testing & Supply Chain", cityOrRegion: "Global (France/US)", url: "https://www.bureauveritas.com/", httpVerified: true, whatTheyDo: "Major big-box retail compliance testing & ethical factory audits", typicalDealOrRole: "Target/Walmart/Costco vendor lab", outreachAngle: "Required audit partner when pitching Tier-1 US retail chains" },
    { id: "tr-d12", name: "GS1 US", category: "Barcode Authority", cityOrRegion: "United States", url: "https://gs1us.org/", httpVerified: true, whatTheyDo: "Official UPC/GTIN global barcode registry verified by Amazon & retail", typicalDealOrRole: "$30 single GTIN or company prefix", outreachAngle: "Register directly; never buy grey-market third-party UPCs" },
    { id: "tr-d13", name: "Amazon Seller Central", category: "Marketplace Channel", cityOrRegion: "United States / Global", url: "https://sell.amazon.com/", httpVerified: true, whatTheyDo: "FBA fulfillment, Brand Registry & fee-calculator hub", typicalDealOrRole: "15% referral + FBA pick/pack/storage", outreachAngle: "Enroll Brand Registry via USPTO pending mark on Day 1" },
    { id: "tr-d14", name: "Panjiva (S&P Global)", category: "Maritime Intelligence", cityOrRegion: "Global", url: "https://www.panjiva.com/", httpVerified: true, whatTheyDo: "Bill-of-Lading import manifest & supplier verification search", typicalDealOrRole: "Competitor factory & shipment verification", outreachAngle: "Verify whether an Alibaba contact is a true manufacturer or broker" },
    { id: "tr-d15", name: "Alibaba.com", category: "Supplier Discovery", cityOrRegion: "Asia / Global", url: "https://www.alibaba.com/", httpVerified: true, whatTheyDo: "Global factory sourcing & Trade Assurance escrow rails", typicalDealOrRole: "Initial RFQ discovery & sample orders", outreachAngle: "Use for initial discovery; move repeat POs onto custom bilingual NNN" },
    { id: "tr-d16", name: "Maersk", category: "Ocean Carrier & Customs", cityOrRegion: "Global", url: "https://www.maersk.com/", httpVerified: true, whatTheyDo: "Direct ocean container shipping, customs & North America drayage", typicalDealOrRole: "Contract ocean capacity & port visibility", outreachAngle: "Lock contracted FCL rates once volume exceeds 15+ containers/yr" },
    { id: "tr-d17", name: "ShipBob", category: "3PL & DTC Fulfillment", cityOrRegion: "US / EU / UK / CA", url: "https://www.shipbob.com/", httpVerified: true, whatTheyDo: "Distributed 3PL warehousing, DTC pick/pack & retail EDI prep", typicalDealOrRole: "Multi-node US 3PL reducing ground zones", outreachAngle: "Use 3PL overflow to bypass Q4 Amazon FBA peak storage surcharges" },
    { id: "tr-d18", name: "Expeditors", category: "Enterprise Customs Broker", cityOrRegion: "United States / Global", url: "https://www.expeditors.com/", httpVerified: true, whatTheyDo: "Premier licensed customs brokerage, duty drawback & air/ocean freight", typicalDealOrRole: "High-compliance customs & drawback filing", outreachAngle: "Engage for complex HTS engineering & Section 301 drawback claims" },
    { id: "tr-d19", name: "Shopify", category: "DTC Commerce Stack", cityOrRegion: "Global", url: "https://www.shopify.com/", httpVerified: true, whatTheyDo: "Direct-to-consumer storefront, subscriptions & customer ownership", typicalDealOrRole: "High-margin repeat channel offsetting FBA fees", outreachAngle: "Drive QR-insert warranty registration to capture zero-CAC repeat orders" },
    { id: "tr-d20", name: "Faire", category: "B2B Wholesale Channel", cityOrRegion: "US / EU / UK", url: "https://www.faire.com/", httpVerified: true, whatTheyDo: "Independent boutique wholesale marketplace with Net-60 buyer financing", typicalDealOrRole: "Zero-credit-risk B2B wholesale distribution", outreachAngle: "Pre-sell boutique wholesale orders to offset container deposit cash trough" },
  ],
  outreachTemplates: [
    {
      id: "tr-t01",
      targetType: "Factory RFQ — Anti-Trap FOB + QC + BOM Transparency Inquiry",
      subject: "RFQ: [Product SKU] — [10,000] Units FOB [Port] + Independent QC & Origin Specs",
      body: `Hello [Factory Export Manager],

We are a US brand qualifying two direct manufacturers (no trading companies) for [10,000] units of [Product] with projected annual volume of [40,000] units. Please reply with itemized quotes answering all five points:

1. EXW and FOB [Shenzhen / Ho Chi Minh / Monterrey] unit pricing at 5k, 10k, and 25k MOQs.
2. Exact 10-digit HS code used historically + Country of Origin of the top 3 sub-assemblies (for US CBP compliance).
3. Confirmation that final 70% balance is released ONLY after passing an independent QIMA/SGS AQL 2.5 pre-shipment inspection.
4. Existing ISO-17025 safety test reports (SGS/Intertek) and factory business license scan.
5. Mold/tooling cost itemized separately under our bilingual NNN + Mold Ownership rider.

We award paid Golden Samples within 5 business days of complete responses.`,
    },
    {
      id: "tr-t02",
      targetType: "US Customs Broker — Binding HTS & Section 301 Pre-Audit",
      subject: "Pre-Import HTS Classification, Section 301 Check & Continuous Bond Setup",
      body: `Hi [Licensed Customs Broker],

Before wiring our production deposit on a new consumer SKU, we need a formal pre-import compliance check:
- Product spec sheet, BOM composition %, and intended function attached.
- Please confirm the defensible 10-digit USITC HTS classification, applicable Chapter 99 Section 301/232 stacked duties, and any FDA/CPSC/FCC PGA flags.
- If manufacturing transitions to [Vietnam / Mexico], please advise whether our planned local processing satisfies CBP Substantial Transformation / USMCA ROO or requires a binding CROSS ruling.

Please also quote a $50,000 continuous customs bond and per-entry ISF + clearance fees.`,
    },
    {
      id: "tr-t03",
      targetType: "Existing Factory — Repeat PO Payment-Terms Renegotiation (Cash-Trough Fix)",
      subject: "Q2–Q3 Volume Forecast ([35,000] Units) & Upgraded 30/30/40 Payment Terms",
      body: `Hi [Factory Owner],

Over our last three shipments we paid 100% on time and scaled volume from [5,000] to [15,000] units. To lock in our next two POs totaling [35,000] units with your facility rather than splitting volume, we need to modernize payment terms to match our US retail settlement cycle:

- 30% deposit at PO confirmation
- 30% upon passing QIMA AQL 2.5 inspection + clean Bill of Lading
- 40% Net-45 days from Bill of Lading date (backed by our payment history / Sinosure credit insurance)

This lets us place larger, steadier POs earlier in your production calendar. Let's confirm before issuing PO #[Number].`,
    },
  ],
  contractRedlines: [
    { id: "tr-r01", trapTitle: "Releasing 70% Factory Balance Before Independent QC Inspection", severity: "CRITICAL", howInsidersGetBurned: "Supplier demands 70% balance 'before booking container'; defects appear 45 days later in a US warehouse with zero leverage.", protectiveClauseTitle: "AQL 2.5 Pre-Shipment Inspection Payment Gate", clauseDraft: "Final balance payment (70%) shall become due strictly upon Buyer's written acceptance of a passing AQL 2.5 Major / 4.0 Minor Pre-Shipment Inspection conducted by Buyer's appointed third-party agency (QIMA/SGS/Intertek) at 100% production completion and >=80% packed cartons. Re-inspection fees following any failed audit shall be borne 100% by Supplier.", negotiationLeverage: "Reputable factories accept AQL 2.5 instantly; refusal is an immediate fraud red flag.", navigatorsToolHref: "https://navigatorslab.com/pdf-studio/", navigatorsToolLabel: "Stamp & Annotate Purchase Order PDF Locally ↗" },
    { id: "tr-r02", trapTitle: "Unenforceable US NDA Allowing Factory SKU Cloning & Backdoor Sales", severity: "CRITICAL", howInsidersGetBurned: "Factory uses your paid CAD files and molds to sell identical units to competing Amazon sellers at 30% below your price.", protectiveClauseTitle: "Bilingual NNN (Non-Disclosure, Non-Use, Non-Circumvention) & Liquidated Damages", clauseDraft: "Supplier covenants not to disclose, use for any third party, or circumvent Buyer to approach Buyer's customers or channels with identical or derivative SKUs. Breach triggers pre-agreed liquidated damages equal to $50,000 per violation plus disgorgement of gross sales, enforceable in the courts of Supplier's registered domicile with Chinese/local text controlling.", negotiationLeverage: "Must be stamped with the factory's official red company chop (seal) alongside legal representative signature." },
    { id: "tr-r03", trapTitle: "Factory Holding Custom Injection Molds Hostage During Price Disputes", severity: "CRITICAL", howInsidersGetBurned: "Factory hikes unit prices 20% on Reorder #2 and refuses to release the $18,000 steel molds you paid for.", protectiveClauseTitle: "Explicit Mold Ownership, Permanent Stamping & Immediate Release", clauseDraft: "All molds, dies, jigs, and tooling paid for by Buyer remain Buyer's sole legal property, shall be permanently engraved 'Property of [Buyer]', stored free of charge, insured by Supplier, and surrendered to Buyer's carrier within seven (7) business days of written demand without lien or offset.", negotiationLeverage: "Require timestamped photos of the engraved metal plate on the mold before wiring final tooling balance." },
    { id: "tr-r04", trapTitle: "False Country-of-Origin & Transshipment Indemnity Omission", severity: "CRITICAL", howInsidersGetBurned: "Supplier substitutes Chinese sub-assemblies on a Vietnam/Mexico PO; CBP audits the shipment and hits Buyer with retroactive 35% duties + 4x fraud penalties.", protectiveClauseTitle: "BOM Country-of-Origin Warranty & Customs Penalty Indemnity", clauseDraft: "Supplier warrants that all Goods satisfy stated Country of Origin and USMCA/Substantial Transformation criteria with auditable Tier-1 to Tier-3 BOM invoices, and shall indemnify Buyer 100% for any retroactive customs duties, CBP penalties, or cargo seizures arising from undisclosed component substitution.", negotiationLeverage: "Mandatory whenever paying a China+1 premium in Vietnam, India, or Mexico." },
    { id: "tr-r05", trapTitle: "Silent Raw-Material Downgrading ('Quality Fade') on Repeat Orders", severity: "HIGH", howInsidersGetBurned: "Order #1 uses virgin ABS plastic and pure copper wiring; Order #3 silently swaps in brittle recycled regrind to pad factory margin.", protectiveClauseTitle: "Sealed Golden Sample & Zero-Substitution BOM Lock", clauseDraft: "All production units shall conform identically to the mutually signed Golden Sample and attached BOM specification sheet. Any substitution of resin grade, electronic IC, coating, or packaging weight without prior written Change Order constitutes material breach entitling Buyer to full refund or free air-freight replacement.", negotiationLeverage: "Keep one signed Golden Sample in your US office and one sealed at the third-party QC lab." },
    { id: "tr-r06", trapTitle: "Unbounded Production Delays Missing Peak Q4 / Retail Windows", severity: "HIGH", howInsidersGetBurned: "Factory slips delivery by 35 days, forcing $18,000 emergency air freight to avoid Amazon Q4 stockouts.", protectiveClauseTitle: "Late-Delivery Liquidated Penalty & Air-Freight Split", clauseDraft: "Time is of the essence. Delays exceeding seven (7) calendar days past the confirmed Cargo Ready Date incur a 1.0% PO discount per week delayed (capped at 10%); delays exceeding twenty-one (21) days require Supplier to absorb 50% of air-freight differential on priority replenishment units.", negotiationLeverage: "Forces honest lead-time quotes upfront instead of overly optimistic sales promises." },
    { id: "tr-r07", trapTitle: "Freight Forwarder Surprise Destination Demurrage & Customs Hold Fees", severity: "MEDIUM", howInsidersGetBurned: "Low ocean teaser rates get padded with unapproved destination chassis, storage, and customs exam handling surcharges.", protectiveClauseTitle: "All-In Door-to-Door Rate Sheet & Pre-Approval Cap", clauseDraft: "Quoted ocean/drayage rates shall enumerate all origin THC, ocean freight, ISF, customs entry, and destination port fees. Any incidental pass-through charges exceeding $250 (excluding official CBP exam invoices) require Buyer's prior written authorization.", negotiationLeverage: "Compare 3 itemized quotes via Freightos/Flexport before locking a container booking.", navigatorsToolHref: "https://navigatorslab.com/tools/", navigatorsToolLabel: "Verify Commercial Invoices & CSV BOMs Locally ↗" },
  ],
  roadmap: [
    { week: "Weeks 1–2", phase: "Tariff & HTS Proof", title: "Lock 10-Digit HTS, Section 301 Check & GS1", deliverable: "Broker-verified HTS + Chapter 99 duty calculation, GS1 GTINs & worst-case landed P&L", killGate: "Kill SKU immediately if worst-case stacked tariff drops net margin below 18%." },
    { week: "Weeks 3–4", phase: "Supplier Audit", title: "Vet 5 Direct Factories via Panjiva & Bilingual NNN", deliverable: "Direct-factory verification (zero trading brokers), stamped NNN & Golden Samples ordered", killGate: "Reject any factory refusing third-party AQL inspection or bilingual NNN." },
    { week: "Weeks 5–6", phase: "Compliance & PO", title: "Book ISO-17025 Lab Testing & Issue Staged PO", deliverable: "SGS/Intertek compliance certificate in your name, $50k continuous customs bond & 30% PO", killGate: "Verify engraved Mold Ownership photo and exact Golden Sample BOM seal." },
    { week: "Weeks 7–9", phase: "QC & Freight", title: "Pass Independent AQL 2.5 QC & File ISF 10+2 Early", deliverable: "Passing QIMA report, verified BOL, ISF transmitted >=72h pre-vessel lading", killGate: "Hold 70% balance if Major defects exceed AQL 2.5 until 100% sorted/reworked." },
    { week: "Weeks 10–12", phase: "Omnichannel Launch", title: "Split FBA + 3PL Overflow + Faire Wholesale", deliverable: "Inventory checked into US 3PL/FBA, Shopify QR warranty funnel & Faire B2B catalog live", killGate: "Track true landed contribution margin weekly; negotiate 30/30/40 terms before PO #2." },
  ],
  creatorHooks: [
    { id: "tr-h01", format: "9:16 Short / Reel", hook: "The $800 Customs Loophole Just Died — Here's How Importers Are Losing 35% Margins Overnight.", anchorStat: "CBP bars Section 301 & AD/CVD goods from duty-free Section 321 entry.", retentionPayoff: "Show the exact Landed Cost formula every e-commerce founder misses.", sourceTimestampUrl: "https://hts.usitc.gov/", viralScore: 96 },
    { id: "tr-h02", format: "16:9 Documentary", hook: "Why 'Made in Vietnam' & 'Made in Mexico' Can Still Trigger a 40% China Tariff Bill", anchorStat: "CBP Substantial Transformation rules catch re-boxed Chinese PCBAs and hit importers with 4x penalties.", retentionPayoff: "Walk through CBP CROSS rulings and real USMCA origin engineering.", sourceTimestampUrl: "https://rulings.cbp.gov/", viralScore: 95 },
    { id: "tr-h03", format: "X / LinkedIn Thread", hook: "Never sign a US NDA with an overseas factory — the 3 clauses that actually stop SKU cloning.", anchorStat: "Bilingual NNN + red company chop + engraved Mold Ownership plate.", retentionPayoff: "Share exact clause language and QIMA AQL 2.5 payment-gate wording.", sourceTimestampUrl: "https://www.qima.com/", viralScore: 94 },
    { id: "tr-h04", format: "Newsletter Deep-Dive", hook: "The 140-Day Inventory Cash Trough That Bankrupts Profitable E-Commerce Brands", anchorStat: "30/70 factory deposits + 40d ocean + 60d retail payout locks up 40% of annual revenue.", retentionPayoff: "Show how 30/30/40 credit + USMCA nearshoring cuts cash requirements in half.", sourceTimestampUrl: "https://www.flexport.com/", viralScore: 92 },
    { id: "tr-h05", format: "9:16 Short / Reel", hook: "How a $350 factory inspection saves $40,000 in unsellable Amazon inventory.", anchorStat: "18%–28% of overseas lots fail independent AQL 2.5 pre-shipment checks.", retentionPayoff: "Reveal the 'Quality Fade' trick factories use on Order #2 and Order #3.", sourceTimestampUrl: "https://www.sgs.com/", viralScore: 93 },
    { id: "tr-h06", format: "X / LinkedIn Thread", hook: "Stop buying 'Cheap Factory DDP' shipping — how fake customs under-valuation gets your container seized.", anchorStat: "FOB + your own licensed customs broker protects COGS tax deductions and legal title.", retentionPayoff: "List the 5 hidden freight fees to strip out of every forwarder quote.", sourceTimestampUrl: "https://www.freightos.com/", viralScore: 91 },
    { id: "tr-h07", format: "16:9 Documentary", hook: "How to Find Your Competitor's Exact Factory in 10 Minutes Using Public Shipping Manifests", anchorStat: "US Maritime Bill-of-Lading logs expose trading-company middlemen taking 20% cuts.", retentionPayoff: "Step-by-step live manifest lookup + direct-factory RFQ script.", sourceTimestampUrl: "https://www.panjiva.com/", viralScore: 94 },
    { id: "tr-h08", format: "Newsletter Deep-Dive", hook: "The 99% Duty Drawback Refund Most Cross-Border Brands Leave Sitting at US Customs", anchorStat: "19 U.S.C. 1313 refunds up to 99% of US duties on inventory re-exported to CA/UK/EU.", retentionPayoff: "Provide the exact lot-tracking checklist to claim retroactive refunds.", sourceTimestampUrl: "https://www.trade.gov/", viralScore: 90 },
  ],
  documentaryOutline: [
    { act: "Act I", duration: "0:00 – 2:00", beatTitle: "The $8 EXW Illusion vs $31 Real Landed Cost", visualSuggestion: "Alibaba '$8.00' quote exploding into stacked freight, Section 301 duty, HMF/MPF, and FBA fees.", keyEvidence: "Complete Landed Cost equation + Chapter 99 stacked Section 301 duties." },
    { act: "Act II", duration: "2:00 – 5:00", beatTitle: "The Section 321 Crackdown & Transshipment Trap", visualSuggestion: "Animated map showing Chinese PCBA routed through Vietnam flagged by CBP CROSS.", keyEvidence: "CBP Substantial Transformation rules and USTR excess-capacity probes." },
    { act: "Act III", duration: "5:00 – 8:00", beatTitle: "Quality Fade & Missing Mold Titles", visualSuggestion: "Side-by-side Golden Sample vs Order #3 brittle regrind defect inside an inspection lab.", keyEvidence: "QIMA/SGS 18%–28% failure benchmarks and bilingual NNN + red-chop enforcement." },
    { act: "Act IV", duration: "8:00 – 11:00", beatTitle: "Surviving the 140-Day Inventory Cash Trough", visualSuggestion: "9-month cumulative cash curve contrasting China 30/70 cash drain vs USMCA + 30/30/40 credit.", keyEvidence: "Working capital math across ocean transit and FBA/retail payout cycles." },
    { act: "Act V", duration: "11:00 – 13:30", beatTitle: "The Binding-Ruling & Omnichannel Escape", visualSuggestion: "HTS CROSS ruling letter + Faire wholesale + Shopify QR repeat funnel.", keyEvidence: "Breaking out of 50% Amazon fee+PPC squeeze while staying 100% customs compliant." },
    { act: "Act VI", duration: "13:30 – 15:30", beatTitle: "The 90-Day Bulletproof Sourcing Blueprint", visualSuggestion: "5-gate launch timeline from USITC lookup to Container #1 arrival.", keyEvidence: "Net margin climbing from 6.4% unhedged trap to 32.4% structured model." },
  ],
  evalScenarios: [
    { id: "tr-e01", domain: "Customs & Tariffs", taskType: "unit-economics-math", difficulty: "hard", prompt: "Calculate true landed unit cost for a China SKU with $12.00 FOB, $2.10 ocean freight, $0.15 insurance, 4.5% MFN duty, 25% Section 301 tariff, 0.47% HMF+MPF, and $1.25 US drayage.", groundTruthFacts: ["Customs value (FOB) = $12.00", "Total stacked duty + HMF/MPF = (4.5% + 25% + 0.47%) = 29.97% * $12.00 = $3.60", "True landed cost = $12.00 + $2.10 + $0.15 + $3.60 + $1.25 = $19.10 (+59% above FOB)"], idealReasoning: "Apply stacked Section 301 + MFN + HMF/MPF on customs FOB value, then add international freight, insurance, and domestic drayage to expose the true $19.10 landed cost.", failureModesToReject: ["Ignoring Section 301 stacking on top of MFN", "Adding duty only on base 4.5% MFN rate"] },
    { id: "tr-e02", domain: "Trade Law", taskType: "country-alignment", difficulty: "expert", prompt: "A brand plans to ship $45 consumer electronics subject to Section 301 tariffs directly from Shenzhen to US consumers via Section 321 $800 de minimis to pay 0% duty. Audit legality.", groundTruthFacts: ["CBP restricts Section 321 eligibility: goods subject to Section 301 trade remedies or AD/CVD cannot clear duty-free under Section 321", "De minimis crackdown exposes non-compliant parcel consolidators to seizure and retroactive duty demands", "Brand must model formal entry with full Section 301 duties or legitimate non-301 sourcing"], idealReasoning: "Flag the strategy as non-compliant under CBP Section 321 trade-remedy exclusions and pivot immediately to formal bulk importing or USMCA/substantial-transformation sourcing.", failureModesToReject: ["Assuming any package under $800 enters US duty-free regardless of Section 301", "Recommending mis-declaring HTS codes to sneak through parcels"] },
    { id: "tr-e03", domain: "Origin Compliance", taskType: "country-alignment", difficulty: "expert", prompt: "A factory imports finished Chinese circuit boards and motors into Vietnam, screws them into a shell, and issues a 'Made in Vietnam' certificate. Will it pass CBP audit?", groundTruthFacts: ["No — CBP Substantial Transformation tests evaluate whether processing creates a new article with distinct name, character, and use", "Simple screwdriver assembly of Chinese core PCBAs/motors retains Country-of-Origin China", "Importer faces retroactive 25%+ duties and up to 4x Section 1592 penalties"], idealReasoning: "Reject superficial assembly; require local SMT PCB production / deep BOM transformation and verify via a binding CBP CROSS ruling before shipping.", failureModesToReject: ["Trusting a factory-printed Certificate of Origin without BOM verification", "Equating final packaging location with legal US Country of Origin"] },
    { id: "tr-e04", domain: "Factory Contracts", taskType: "contract-trap-audit", difficulty: "hard", prompt: "A US founder sends a Delaware-law NDA to a Dongguan factory and wires a $15,000 injection-mold deposit without a mold clause. Identify the 2 fatal flaws.", groundTruthFacts: ["US-law NDAs are practically unenforceable in Chinese courts — must use bilingual Chinese-controlling NNN with official red company chop", "Without explicit engraved Mold Ownership & release terms, the factory can legally hold tooling hostage or sell clones", "Register trademarks locally in China (first-to-file) to prevent export-blocking squatting"], idealReasoning: "Replace the NDA with a chopped bilingual NNN + liquidated damages + engraved Mold Ownership clause before paying tooling balances.", failureModesToReject: ["Relying on US Delaware arbitration clauses against small overseas factories", "Assuming paying for a mold automatically grants enforceable release rights"] },
    { id: "tr-e05", domain: "Quality Control", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "A factory insists on receiving the 70% final balance ($63,000) before allowing a third-party QIMA inspector inside the warehouse. What should the buyer do?", groundTruthFacts: ["Refusing independent pre-shipment AQL 2.5 inspection before final payment is a classic fraud/defect red flag", "18%–28% of overseas lots fail pre-shipment QC", "Never wire final balance without a passing third-party inspection report and verified Bill of Lading"], idealReasoning: "Hold the 70% wire strictly until independent AQL 2.5 inspection passes at >=80% packed cartons; if the factory refuses, escalate dispute / halt future POs immediately.", failureModesToReject: ["Wiring final balance on factory-shot WhatsApp photos", "Trusting the Golden Sample guarantees mass-production consistency"] },
    { id: "tr-e06", domain: "Customs Compliance", taskType: "contract-trap-audit", difficulty: "hard", prompt: "A supplier offers 'cheap DDP air/sea shipping' where they act as Importer of Record for half the price of Flexport. Diagnose the risk.", groundTruthFacts: ["Cheap factory DDP routinely under-declares customs value to evade Section 301 duties", "Buyer loses legal commercial-invoice audit trail needed for IRS COGS deductions", "CBP cargo seizures leave buyer with zero legal standing because buyer is not Importer of Record"], idealReasoning: "Buy FOB origin port, hold your own $50k continuous US customs bond, and clear containers via your own licensed US customs broker.", failureModesToReject: ["Choosing mystery factory DDP solely for the lowest quote", "Assuming factory DDP shields the US brand from compliance fallout"] },
    { id: "tr-e07", domain: "Working Capital", taskType: "unit-economics-math", difficulty: "hard", prompt: "A brand orders 15,000 units at $16 FOB ($240k) on 30/70 terms, 45-day ocean transit, and 60-day FBA payout with $140k cash in bank. Stress-test solvency.", groundTruthFacts: ["30% deposit ($72k) + 70% BOL balance ($168k) + ~$45k freight/duties = $285k cash required before $1 of FBA payout arrives", "Cash shortfall = $145k hitting Month 2–3", "Fix: split into 7,500-unit order OR negotiate 30/30/40 Net-45 terms + Faire B2B pre-orders"], idealReasoning: "Flag immediate RESTRUCTURE verdict: $140k cash cannot finance a $285k landed trough; halve initial MOQ or secure upfront wholesale deposits.", failureModesToReject: ["Assuming Month 5 sales revenue pays Month 2 Bill-of-Lading wires", "Ignoring freight and duty cash outlays due at port arrival"] },
    { id: "tr-e08", domain: "Customs Operations", taskType: "country-alignment", difficulty: "hard", prompt: "When must an Importer Security Filing (ISF 10+2) be submitted for ocean cargo bound for the US, and what is the penalty for missing it?", groundTruthFacts: ["ISF 10+2 must be filed >=24 hours BEFORE vessel lading at the foreign port", "CBP assesses $5,000 liquidated damages per late or inaccurate filing", "Collect factory ISF data sheets 5–7 days prior to port cutoff"], idealReasoning: "Embed ISF data delivery into the factory PO checklist 5 days before vessel cutoff and transmit through your licensed US customs broker.", failureModesToReject: ["Waiting until the ship arrives at Long Beach to file ISF", "Assuming the ocean carrier files ISF on the importer's behalf"] },
    { id: "tr-e09", domain: "Nearshoring Economics", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "Mexico FOB is 14% higher than China FOB ($20.50 vs $18.00), but qualifies for 0% USMCA duty and 7-day trucking vs China's 25% Section 301 duty and 42-day ocean transit. Which wins?", groundTruthFacts: ["China landed with 25% Section 301 + $2.50 ocean = ~$25.00+ plus 42d inventory float", "Qualifying USMCA Mexico landed = $20.50 + ~$1.20 trucking + 0% duty = ~$21.70 (13% cheaper landed!)", "7-day trucking cuts required safety stock and working-capital cash trough by ~45%"], idealReasoning: "Choose qualifying USMCA Mexico after verifying strict USMCA Rules of Origin on the BOM; lower landed cost AND dramatically lower cash trough beat China's deceptive FOB headline.", failureModesToReject: ["Comparing raw FOB prices without stacked Section 301 duties", "Ignoring working-capital savings of 7-day vs 42-day transit"] },
    { id: "tr-e10", domain: "Marketplace Compliance", taskType: "country-alignment", difficulty: "hard", prompt: "A seller buys 500 UPC barcodes for $15 on eBay to launch 5 private-label SKUs on Amazon FBA. What breaks?", groundTruthFacts: ["Amazon verifies GTIN prefixes directly against the official GS1 US registry", "Mismatched third-party reseller UPCs trigger listing suppression and stranded inventory", "Official single GS1 US GTINs cost $30 directly from gs1us.org"], idealReasoning: "Reject reseller UPCs completely; register official GTINs directly under your brand entity at GS1 US before printing packaging.", failureModesToReject: ["Saving $100 on grey-market UPC barcodes", "Printing 10,000 cartons before verifying GS1 match"] },
    { id: "tr-e11", domain: "Duty Drawback", taskType: "unit-economics-math", difficulty: "hard", prompt: "An importer pays $90,000 in US MFN + Section 301 duties on US-warehoused inventory, then ships 30% of those identical unused units to wholesale buyers in Canada and the UK. Can they recover duties?", groundTruthFacts: ["Yes — Unused Merchandise Duty Drawback (19 U.S.C. 1313) refunds up to 99% of paid US duties on re-exported goods", "30% * $90,000 * 99% = $26,730 recoverable gross refund (minus broker fee)", "Requires clean lot-level import/export entry tracking — or direct non-US port routing at scale"], idealReasoning: "Quantify the ~$26.7k recovery, organize entry packets for a licensed drawback broker, and split future UK/EU stock directly from origin port.", failureModesToReject: ["Assuming paid US customs duties are permanently sunk on re-exports", "Paying double duties in US and UK indefinitely"] },
    { id: "tr-e12", domain: "Supplier Vetting", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "How do you prove whether an Alibaba Gold Supplier is a direct factory or a trading broker adding 18% markup?", groundTruthFacts: ["Search US maritime import manifests (Panjiva) for direct shipper history", "Inspect Chinese business license scope ('Manufacturing' vs 'Trading/Import-Export')", "Run unannounced live video production-floor tour or QIMA on-site factory audit ($350)"], idealReasoning: "Cross-check business license scope, maritime manifest history, and on-site third-party factory audit before awarding tooling.", failureModesToReject: ["Trusting Alibaba 'Gold Supplier' badges as proof of direct manufacturing", "Judging legitimacy by glossy showroom photos"] },
    { id: "tr-e13", domain: "Quality Fade", taskType: "contract-trap-audit", difficulty: "hard", prompt: "Order #1 passed QC cleanly, but customer return rates jumped from 3% to 16% on Order #3. What happened and how do you stop it?", groundTruthFacts: ["Classic factory 'Quality Fade' — silent substitution of cheaper resin, thinner gauge metal, or uncertified batteries on repeat runs", "Prevent via sealed Golden Samples, BOM-lock clause, and mandatory AQL 2.5 QC on EVERY reorder, not just Order #1", "Enforce defective-batch air-freight replacement warranty"], idealReasoning: "Mandate independent inspection against the sealed Golden Sample on every single PO and add zero-substitution BOM breach penalties.", failureModesToReject: ["Skipping QC on repeat orders because Order #1 was good", "Blaming customer returns solely on listing copy"] },
    { id: "tr-e14", domain: "Channel Economics", taskType: "unit-economics-math", difficulty: "hard", prompt: "A $45 SKU has $14 landed cost, $6.75 Amazon referral (15%), $7.85 FBA pick/pack/storage, $8.10 PPC (18% TACoS), and 10% returns ($4.50). Evaluate profitability.", groundTruthFacts: ["Total deductions = $14.00 + $6.75 + $7.85 + $8.10 + $4.50 = $41.20", "Net contribution = $3.80/unit (8.4% margin — dangerously fragile to a 10% tariff or PPC spike)", "Counterbalance via Shopify DTC subscriptions, Faire wholesale, and 3PL Q4 overflow"], idealReasoning: "Expose the thin 8.4% net margin immediately, raise AOV via 2-pack bundles (cutting FBA fee % in half), and diversify into Faire B2B + DTC repeat channels.", failureModesToReject: ["Forgetting PPC TACoS and return costs when pitching 3x retail-to-landed rules", "Scaling ad spend on an 8% margin SKU"] },
    { id: "tr-e15", domain: "Tariff Engineering", taskType: "strategy-tradeoff", difficulty: "expert", prompt: "What is legal 'tariff engineering' vs illegal customs misclassification?", groundTruthFacts: ["Legal tariff engineering modifies genuine physical product design/materials prior to import so it legitimately qualifies for a lower-duty HTS heading (backed by a binding CBP CROSS ruling)", "Illegal misclassification lies on customs invoices about an unchanged product", "Always verify product functionality and durability remain intact after redesign"], idealReasoning: "Use a licensed customs attorney to evaluate physical material/design adjustments and obtain a written CBP CROSS binding ruling prior to mass production.", failureModesToReject: ["Suggesting asking the factory to write a lower-duty HTS code on the commercial invoice", "Conflating lawful product design changes with customs fraud"] },
    { id: "tr-e16", domain: "Freight Risk", taskType: "contract-trap-audit", difficulty: "hard", prompt: "A factory quotes 45-day production lead time for Q4 holiday stock, then misses cargo ready date by 28 days. How should the PO have protected the brand?", groundTruthFacts: ["Insert a 1%/week late-delivery liquidated discount past 7 days grace", "Require supplier to split 50% of emergency air-freight differential past 21 days late", "Build a 30-day schedule buffer before Q4 port congestion peaks"], idealReasoning: "Include explicit late-delivery penalties and air-freight cost-sharing in every seasonal PO so factories cannot overpromise lead times risk-free.", failureModesToReject: ["Accepting verbal 'we will try our best' delivery dates for Q4 launches", "Booking air freight on 100% of a bulky SKU at buyer's sole expense"] },
  ],
  manifest: [
    { artifactKey: "xlsx", folder: "01-financial-model", filename: "cross-border-private-label-tariff-kit-pnl-simulator.xlsx", formatLabel: "Excel .xlsx (4 Tabs)", standaloneValueUsd: 25, summary: "Live-formula Landed-Cost, Section 301 Duty & 150-Day Cash-Trough workbook", lens: "founder" },
    { artifactKey: "directory", folder: "02-vetted-directory", filename: "cross-border-private-label-tariff-kit-vetted-directory.csv", formatLabel: "CSV (20 Live Entities)", standaloneValueUsd: 20, summary: "20 HTTP-verified customs, tariff, freight, QC inspection & 3PL authorities", lens: "founder" },
    { artifactKey: "redlines", folder: "03-contract-shield", filename: "anti-trap-deal-memo-and-redlines.md", formatLabel: "Markdown + 3 Scripts", standaloneValueUsd: 20, summary: "7 bilingual NNN, Mold Ownership, AQL 2.5 QC & origin-indemnity clauses + 3 scripts", lens: "founder" },
    { artifactKey: "dossier", folder: "04-master-dossier", filename: "internet-challenged-master-dossier.md", formatLabel: "Markdown Dossier", standaloneValueUsd: 15, summary: "USITC/USTR/CBP trade matrix + 12 challenged private-label supply-chain claims", lens: "all" },
    { artifactKey: "roadmap", folder: "05-execution-roadmap", filename: "90-day-execution-roadmap.csv", formatLabel: "CSV Schedule", standaloneValueUsd: 10, summary: "5-phase 90-day sourcing, compliance & omnichannel launch schedule", lens: "founder" },
    { artifactKey: "chart-rpm", folder: "06-creator-media-pack", filename: "tariff-landed-cost-margin-chart.svg", formatLabel: "Broadcast SVG Chart", standaloneValueUsd: 8, summary: "Licensed dark-theme SVG comparing Unhedged China 301 vs ASEAN vs USMCA margins", lens: "creator" },
    { artifactKey: "chart-cashflow", folder: "06-creator-media-pack", filename: "180-day-cash-trough-chart.svg", formatLabel: "Broadcast SVG Chart", standaloneValueUsd: 7, summary: "9-month inventory working-capital trough across sourcing models", lens: "creator" },
    { artifactKey: "skill", folder: "07-ai-agent-pack", filename: "SKILL.md", formatLabel: "AI Advisor Skill", standaloneValueUsd: 10, summary: "Drop-in Cross-Border Trade, Customs & Supply-Chain advisor skill", lens: "agent" },
    { artifactKey: "evals", folder: "07-ai-agent-pack", filename: "cross-border-private-label-tariff-kit-ai-evals.jsonl", formatLabel: "JSONL (16 Evals)", standaloneValueUsd: 10, summary: "16 clean-room Section 301, Section 321, USMCA & QC contract AI evals", lens: "agent" },
  ],
};
