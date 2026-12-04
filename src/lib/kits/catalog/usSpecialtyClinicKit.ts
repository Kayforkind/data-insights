import type { ExecutionKit } from "../types";

/**
 * Batch #1 · Kit #3: US Independent Specialty Clinic, Prior-Auth Defense & Payer-Mix Operating Kit.
 * Grounded in CMS CY 2025 Medicare PFS ($32.35 conversion factor, -2.83%), AMA Prior Authorization
 * Survey (32% often/always denied, 13 hrs/wk, >80% appeal overturn), and MGMA overhead benchmarks.
 * Every directory URL was live-verified HTTP 200.
 */
export const US_SPECIALTY_CLINIC_KIT: ExecutionKit = {
  slug: "us-independent-clinic-prior-auth-margins",
  badge: "Batch #1 · Kit #3",
  title: "US Independent Specialty Clinic, Prior-Auth Defense & Payer-Mix Operating Kit",
  subtitle:
    "CMS 2025 Medicare fee-schedule cuts, AMA prior-authorization denial math, MGMA clinic overhead traps, payer Days-in-AR cash-trough simulator, and healthcare ops AI pack.",
  sector: "Healthcare Operations & Insurance",
  jurisdiction: "United States (CMS Medicare + Commercial Payers)",
  completenessScore: 94,
  standaloneValueUsd: 135,
  launchPriceUsd: 19,
  updatedIso: "2026-12-04",
  heroThesis:
    "Independent US medical practices are caught in a structural scissors squeeze: CMS finalized a -2.83% Medicare PFS conversion factor cut to $32.35 in CY 2025 while MGMA practice overhead consumes 48%–65% of revenue and automated payer prior-authorization denials hit 32% of requests — yet practices that systematize appeals (>80% overturn rate), renegotiate commercial payer carve-outs, and layer direct-pay ancillaries defend 24%–32% net margins.",
  primaryInsiderSource: {
    title: "CMS CY 2025 Physician Fee Schedule Final Rule + AMA Prior Authorization Survey + MGMA Cost Survey",
    channel: "CMS / AMA / MGMA Primary Healthcare Economics Corpus",
    url: "https://www.cms.gov/medicare/payment/fee-schedules/physician",
    durationLabel: "Multi-Source Regulatory & Operator Corpus",
    chaptersAnalyzed: 12,
  },
  newsDeltaKeywords: [
    "medicare",
    "cms",
    "prior authorization",
    "clinic",
    "healthcare",
    "payer",
    "insurance",
    "unitedhealth",
    "ehr",
    "billing",
    "hipaa",
    "physician",
  ],
  countryProfile: {
    jurisdiction: "United States Outpatient & Specialty Healthcare Market",
    regionLabel: "CMS CY 2025 + AMA + MGMA Aligned",
    currencyCode: "USD",
    fxPerUsd: 1,
    summary:
      "US independent clinics face diverging reimbursement rails: statutory Medicare rates compress annually under MACRA budget neutrality while commercial insurers pay 125%–220% of Medicare but deploy algorithmic prior-authorization friction and 45–95 day AR settlement delays. Survival depends on clean-claim scrubbing (>97% first-pass acceptance), payer-contract rate escalators, and non-reimbursed cash-pay/ancillary buffers.",
    metrics: [
      {
        label: "CMS CY 2025 Conversion Factor",
        value: "$32.35 (-2.83%)",
        source: "CMS Final Rule (CY 2025 PFS)",
        year: "2025",
        implication: "Down $0.94 from CY 2024 ($33.29), directly compressing Medicare-heavy outpatient margins.",
      },
      {
        label: "MGMA Clinic Overhead Ratio",
        value: "48% – 65%",
        source: "MGMA Cost & Revenue Benchmarks",
        year: "2025",
        implication: "Primary care runs 55%–62% overhead; non-surgical specialty 48%–55%; surgical 40%–50%.",
      },
      {
        label: "Prior-Auth Frequent Denial Rate",
        value: "32% Often / Always",
        source: "AMA Prior Authorization Physician Survey",
        year: "2025",
        implication: "74% of physicians report rising denials over 5 years; unappealed denials destroy net profit.",
      },
      {
        label: "Formal Appeal Overturn Rate",
        value: "> 80% Overturned",
        source: "AMA / KFF Prior-Auth Appeals Data",
        year: "2025",
        implication: "Automated first-pass denials collapse under structured peer-to-peer and clinical guideline appeals.",
      },
      {
        label: "Staff Prior-Auth Time Drain",
        value: "13 hrs / wk / MD",
        source: "AMA Physician Survey (~40 PAs/wk)",
        year: "2025",
        implication: "40% of clinics hire dedicated PA-only staff ($55k–$72k loaded/yr) just to unlock earned revenue.",
      },
      {
        label: "Healthy vs Distressed Days in AR",
        value: "32d vs 75–95d",
        source: "MGMA Revenue Cycle Benchmarks",
        year: "2025",
        implication: "Every extra 30 Days-in-AR locks up ~8.2% of annual practice revenue in unpaid working capital.",
      },
    ],
    structuralStrengths: [
      "Formal clinical appeals overturn >80% of automated payer prior-authorization denials when backed by structured templates and peer-to-peer workflows.",
      "Commercial payers still pay 130%–210% of Medicare fee schedules when independent specialty clinics negotiate CPT carve-outs with outcomes data.",
      "Independent outpatient clinics operate at 40%–60% lower facility cost than hospital outpatient departments (HOPDs), creating massive leverage with self-insured employers.",
      "Ancillary diagnostics, cash-pay wellness/membership tiers, and prompt-pay patient portals inject immediate Day-1 cash that shrinks AR troughs.",
    ],
    structuralWeaknesses: [
      "Statutory Medicare fee-schedule cuts erode inflation-adjusted compensation annually while clinical nurse/MA wages compete with hospital systems.",
      "Algorithmic payer downcoding, silent medical-policy edits, and 90-day recoupment clawbacks create severe cash-flow unpredictability.",
      "Legacy EHR and clearinghouse lock-in traps small clinics in 6%–8% percentage-of-collections billing contracts with weak denial follow-up.",
      "Change Healthcare-style clearinghouse outages proved single-rail claims submission can freeze 100% of clinic payroll liquidity overnight.",
    ],
    strategicAlignment: [
      "Never accept evergreen 'percentage of current-year Medicare' commercial payer escalators — freeze contracts to a fixed dollar schedule or CPI+ escalator.",
      "Stand up dual clearinghouse failover + automated pre-submission claim scrubbing targeting >=97% first-pass clean claim rate.",
      "Treat Prior-Auth Appeals as a dedicated profit center with specialty-specific citation templates and 48-hour peer-to-peer escalation.",
      "Build 12%–20% direct-pay / membership / self-insured employer bundled cash flow insulated from commercial payer delays.",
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
    archetypeId: "us-clinic-margins",
    simulatorTitle: "Live US Clinic Payer-Mix, Prior-Auth Denial & Days-in-AR Cash-Trough Simulator",
    regionBadgeLabel: "CMS 2025 + AMA + MGMA Aligned",
    directoryHeading: "20 Live-Verified CMS, Payer, Clearinghouse, EHR, Coding & Credentialing Entities",
    stressTestTitle: "Stress-Test Your Clinic Cash-Flow & Payer-Mix Plan",
    stressTestSubtitle:
      "Enter your clinic operating cash reserve and patient volume plan; we audit it against MGMA overhead, prior-auth denial leakage, and payer Days-in-AR float.",
    defaultReserveUsd: 240_000,
    defaultGoalNote: "3-provider outpatient specialty clinic targeting 65% commercial mix and <40 Days-in-AR",
    primaryChartFilename: "clinic-payer-denial-margin-chart.svg",
    primaryChartButtonLabel: "Download Payer-Mix Margin Chart (.svg) ↓",
    primaryChartSpec: {
      kicker: "NAVIGATORS INSIGHTS · HEALTHCARE UNIT ECONOMICS",
      title: "Why Prior-Auth Leakage & Medicare Cuts Crush Passive Clinics",
      subtitle: "Net Practice Profit per 10,000 Outpatient Encounters Across RCM & Payer Regimes",
      bars: [
        {
          label: "Passive Medicare-Heavy + Manual Fax PA (19% Unrecovered Denials)",
          widthPx: 140,
          color: "#ef4444",
          statText: "7.8% Net Margin ($135k / 9mo)",
        },
        {
          label: "Commercial Carve-Outs + Automated Clearinghouse Scrubbing",
          widthPx: 390,
          color: "#0d9488",
          statText: "21.4% Net Margin ($462k / 9mo)",
        },
        {
          label: "Commercial + Systematic PA Appeals + Direct-Pay Ancillaries",
          widthPx: 600,
          color: "#c89d4c",
          statText: "31.6% Net Margin ($748k / 9mo)",
        },
      ],
    },
    agentSkillSpec: {
      skillName: "us-specialty-clinic-prior-auth-advisor",
      description:
        "Grounded US healthcare practice operations advisor for CMS 2025 fee schedules, commercial payer renegotiation, prior-authorization appeal workflows, MGMA overhead control, and Days-in-AR liquidity.",
      roleSummary:
        "You are a healthcare revenue-cycle director, practice CFO, and payer-contract negotiator grounded in CMS CY 2025 PFS rates, AMA Prior Authorization survey benchmarks, and MGMA clinic financials.",
      nonNegotiableBenchmarks: [
        "CMS CY 2025 Medicare PFS conversion factor is $32.35 (-2.83% vs 2024's $33.29); tying commercial payer rates to 'current-year Medicare %' silently transfers federal cuts onto private revenue.",
        "MGMA clinic overhead runs 55%–62% in primary care, 48%–55% in non-surgical specialty, and 40%–50% in surgical specialty.",
        "AMA survey data shows 32% of physicians experience frequent PA denials and spend 13 hrs/wk on PA admin, yet formal clinical appeals overturn >80% of initial automated denials.",
        "Target <35 Days-in-AR, >=97% first-pass clean claim rate, and dual clearinghouse failover to survive claims-network outages.",
      ],
      mandatoryChecks: [
        "Audit commercial payer contracts for unilateral fee-schedule amendments, 'current-year Medicare' pegs, and retroactive recoupment windows >12 months.",
        "Calculate the exact 90-day working-capital line of credit needed to cover payroll during payer credentialing (CAQH/NPPES) or clearinghouse disruptions.",
        "Verify billing-company contracts require appealing every denial >$150 rather than writing off hard-to-collect claims to pad easy collections.",
        "Check Stark Law / Anti-Kickback compliance (OIG HHS) before launching any ancillary diagnostic or referral partnership.",
      ],
    },
    modelLabel: "Payer & Revenue-Cycle Strategy",
    models: [
      {
        id: "model-a",
        label: "Passive Medicare-Heavy + Manual Fax PA (Margin Trap)",
        unitCostMultiplier: 1.07,
        grossCaptureMultiplier: 0.88,
        ancillaryPerUnitUsd: 6,
        leakageMultiplier: 1.75,
        upfrontCaptureShare: 0.4,
      },
      {
        id: "model-b",
        label: "Commercial Renegotiation + Clean-Claim Scrubbing",
        unitCostMultiplier: 1.0,
        grossCaptureMultiplier: 1.08,
        ancillaryPerUnitUsd: 18,
        leakageMultiplier: 0.9,
        upfrontCaptureShare: 0.8,
      },
      {
        id: "model-c",
        label: "Hybrid Commercial + PA Appeals + Direct-Pay (Optimal)",
        unitCostMultiplier: 0.96,
        grossCaptureMultiplier: 1.2,
        ancillaryPerUnitUsd: 34,
        leakageMultiplier: 0.48,
        upfrontCaptureShare: 1.0,
      },
    ],
    tierLabel: "Clinic Overhead Tier (MGMA)",
    tiers: [
      { id: "tier-1", label: "Lean Outpatient Primary ($102/visit)", baseUnitCostUsd: 102 },
      { id: "tier-2", label: "Non-Surgical Specialty ($146/visit)", baseUnitCostUsd: 146 },
      { id: "tier-3", label: "Procedure / Ambulatory Specialty ($212/visit)", baseUnitCostUsd: 212 },
    ],
    sliders: {
      volumeUnits: { label: "9-Month Billable Patient Encounters", unitSuffix: "visits", min: 2_500, max: 25_000, step: 500 },
      unitYieldUsd: { label: "Blended Allowed Charge per Encounter", unitSuffix: "/visit", min: 115, max: 420, step: 10, isUsd: true },
      efficiencyOrMixPct: { label: "Commercial + Direct-Pay Mix & Clean-Claim %", unitSuffix: "%", min: 20, max: 90, step: 5, isPct: true },
      receivableDelayDays: { label: "Payer Days-in-AR Reimbursement Lag", unitSuffix: "days", min: 25, max: 120, step: 5 },
      upfrontBufferOrOffsetUsd: { label: "Direct Retainer & Cash-Pay Ancillaries", unitSuffix: "USD", min: 0, max: 250_000, step: 5_000, isUsd: true },
    },
    baseLeakageRatePct: 16,
    mixYieldBoostFactor: 0.34,
    mixLeakageCutFactor: 0.65,
    costSplit: [
      { label: "Clinical Support Staff, Nurses & MA Payroll (42%)", share: 0.42, note: "Biggest inflation pressure competing with hospital wages" },
      { label: "Facility Lease, Medical Equipment & Supplies (24%)", share: 0.24, note: "Includes procedure consumables & calibration" },
      { label: "RCM Billing, Prior-Auth Staff & Clearinghouse (15%)", share: 0.15, note: "AMA benchmark: ~13 hrs/wk/MD on PA admin" },
      { label: "EHR, Cybersecurity, HIPAA & Malpractice (12%)", share: 0.12, note: "Dual-clearinghouse & cyber liability mandatory" },
      { label: "Compliance Reserve & Audit Contingency (7%)", share: 0.07, note: "Buffers payer recoupment/clawback disputes" },
    ],
    revenueLabels: [
      { label: "Core Insurance Reimbursement (Allowed)", note: "Medicare + commercial CPT collections" },
      { label: "Commercial Carve-Out & Clean-Claim Lift", note: "Higher contracted fee schedules & fewer write-offs" },
      { label: "In-House Ancillaries & Overturned Appeals", note: "Diagnostics, procedures & >80% PA appeal recovery" },
      { label: "Direct-Pay Membership & POS Collections", note: "Immediate cash collected at check-in" },
    ],
    kpiLabels: {
      totalBudget: "9-Month Clinic Overhead",
      grossRevenue: "Gross Practice Collections",
      netProfit: "Net Clinic Margin (Pre-MD Dist.)",
      peakTrough: "Peak Days-in-AR Cash Trough",
      leakageLabel: "Unrecovered Denials, Downcoding & Bad Debt",
    },
    stressTestRules: {
      trapModelId: "model-a",
      trapRedFlag:
        "Passive Medicare + Manual PA Trap: CMS 2025 conversion factor cuts ($32.35) combined with 16%+ unappealed PA denials squeeze independent practice margins below survival.",
      trapMove:
        "Serve 90-day termination notice on bottom-2 underpaying commercial contracts, install automated eligibility/PA scrubbing, and mandate formal appeal on every denial >$150.",
      lowMixThresholdPct: 50,
      lowMixRedFlag:
        "Weak commercial/clean-claim ratio (<50%): over-reliance on static Medicare/Medicaid rates leaves zero buffer against nurse wage inflation.",
      lowMixMove:
        "Launch high-margin in-office ancillaries and direct employer/cash-pay bundles to lift non-Medicare revenue mix above 60%.",
      highDelayThresholdDays: 60,
      highDelayRedFlag:
        "Severe Days-in-AR lag (>=60 days): payer payment slowdowns force the practice to float 2+ months of clinical payroll out of pocket.",
      highDelayMove:
        "Collect patient copays/deductibles via card-on-file at check-in, enforce 48-hour charge-capture lag, and add secondary clearinghouse failover.",
      fallbackMoves: [
        "Lock a revolving working-capital line equal to 60 days of payroll to survive Change Healthcare-style clearinghouse outages.",
        "Redline commercial payer contracts to unlink escalators from current-year CMS Medicare cuts and cap retrospective clawbacks at 12 months.",
      ],
    },
    defaults: {
      modelOption: "model-b",
      tierOption: "tier-2",
      volumeUnits: 10_000,
      unitYieldUsd: 215,
      efficiencyOrMixPct: 60,
      receivableDelayDays: 55,
      upfrontBufferOrOffsetUsd: 65_000,
    },
  },
  challengedClaims: [
    { id: "cl-c01", category: "Medicare Reimbursement", headline: "CMS CY 2025 finalized a 2.83% Medicare Physician Fee Schedule cut to $32.35", trustTier: "verified-multi-source", insiderClaim: "Independent physicians report effective Medicare pay shrinking every January despite clinical wage inflation.", insiderSourceLabel: "CMS CY 2025 PFS Final Rule", insiderUrl: "https://www.cms.gov/medicare/payment/fee-schedules/physician", internetChallenge: "Verified directly via CMS and AAFP: CY 2025 conversion factor dropped $0.94 from $33.29 (2024) to $32.3465 due to expiring statutory patches and MACRA budget neutrality.", counterEvidence: "Certain E/M complexity add-on codes (e.g., G2211) partially offset cuts for high-acuity longitudinal practices that document properly.", externalSources: [{ label: "CMS PFS", url: "https://www.cms.gov/medicare/payment/fee-schedules/physician" }, { label: "AAFP", url: "https://www.aafp.org/" }], actionableTakeaway: "Model all Medicare revenue on $32.35/RVU and audit E/M complexity add-on capture immediately." },
    { id: "cl-c02", category: "Prior Authorization", headline: "32% of physicians face frequent PA denials, yet >80% of formal appeals overturn them", trustTier: "verified-multi-source", insiderClaim: "Practice managers say payers deploy automated first-pass denials betting busy clinics won't spend time appealing.", insiderSourceLabel: "AMA Prior Authorization Physician Survey", insiderUrl: "https://www.ama-assn.org/", internetChallenge: "Confirmed by AMA survey and KFF Medicare Advantage audit data: 32% report often/always denied, 74% report rising 5-year denials, and formal appeals succeed over 80% of the time.", counterEvidence: "Low-dollar claims (<$120) can cost more in staff labor to appeal manually unless batched via structured clinical appeal templates.", externalSources: [{ label: "AMA", url: "https://www.ama-assn.org/" }, { label: "KFF", url: "https://www.kff.org/" }], actionableTakeaway: "Never auto-write-off PA denials >$150; maintain a library of top-15 specialty appeal templates with peer-reviewed citations." },
    { id: "cl-c03", category: "Clinic Overhead", headline: "Independent clinic overhead eats 48%–65% of gross revenue before doctor pay", trustTier: "verified-multi-source", insiderClaim: "New clinic founders underestimate non-physician payroll, EHR, and compliance overhead by 15+ percentage points.", insiderSourceLabel: "MGMA Cost & Revenue Survey", insiderUrl: "https://www.mgma.com/", internetChallenge: "Verified via MGMA benchmarks: primary care overhead averages 55%–62%, non-surgical specialty 48%–55%, and surgical specialty 40%–50%.", counterEvidence: "Lean direct-primary-care or cash-hybrid micro-clinics without insurance billing staff can run 30%–38% overhead.", externalSources: [{ label: "MGMA", url: "https://www.mgma.com/" }, { label: "MedPAC", url: "https://www.medpac.gov/" }], actionableTakeaway: "Stress-test clinic break-even at >=55% overhead before signing a 7-year medical office lease." },
    { id: "cl-c04", category: "Commercial Payer Traps", headline: "Commercial payer contracts pegged to 'current-year Medicare' silently slash private pay", trustTier: "verified-multi-source", insiderClaim: "Insurers embed '130% of current-year CMS PFS' clauses so every Medicare cut automatically slashes commercial fees too.", insiderSourceLabel: "MGMA & Specialty Society Contracting Guides", insiderUrl: "https://www.mgma.com/", internetChallenge: "Confirmed across state medical association contracting audits: unpegging from current-year CMS to a fixed-year base (e.g., 2022 CMS + 3% CPI) protects 4%–8% of commercial margin.", counterEvidence: "Small solo practices rarely move national payers unless grouped in an Independent Practice Association (IPA) or Clinically Integrated Network (CIN).", externalSources: [{ label: "AMA Contracting", url: "https://www.ama-assn.org/" }, { label: "FACS", url: "https://www.facs.org/" }], actionableTakeaway: "Redline payer renewals to lock a fixed-year CMS baseline or specific CPT dollar carve-outs on your top 15 codes." },
    { id: "cl-c05", category: "Working Capital", headline: "Single-clearinghouse dependency creates existential payroll freeze risk", trustTier: "verified-multi-source", insiderClaim: "The 2024 Change Healthcare cyberattack froze claims cash flow for independent clinics for 30–90 days.", insiderSourceLabel: "AHA / HHS / Clearinghouse Continuity Audits", insiderUrl: "https://www.healthit.gov/", internetChallenge: "Confirmed nationwide: practices lacking a secondary clearinghouse (e.g., Availity + Waystar) and 60-day credit lines were forced into emergency distress loans or PE buyouts.", counterEvidence: "Maintaining dual active ERA/837 connections requires minor quarterly test claims but costs <$300/mo.", externalSources: [{ label: "HealthIT.gov", url: "https://www.healthit.gov/" }, { label: "Availity", url: "https://www.availity.com/" }], actionableTakeaway: "Pre-enroll a backup clearinghouse and keep an undrawn 60-day payroll line of credit active at all times." },
    { id: "cl-c06", category: "Billing Outsourcing", headline: "Percentage-of-collections billing agencies abandon hard-to-collect denied claims", trustTier: "insider-benchmark", insiderClaim: "Outsourced RCM firms charging 6%–8% chase easy clean claims and quietly write off denied claims requiring clinical appeals.", insiderSourceLabel: "AAPC / Independent Practice RCM Audits", insiderUrl: "https://www.aapc.com/", internetChallenge: "Corroborated across independent RCM audits: 80% of revenue takes 20% of effort, leaving agencies misaligned on the final 15% of denied claims that represent 100% of clinic net profit.", counterEvidence: "Transparent RCM vendors with SLA penalties on >90-day AR aging and zero unauthorized write-offs outperform sloppy in-house billing.", externalSources: [{ label: "AAPC", url: "https://www.aapc.com/" }, { label: "AHIMA", url: "https://www.ahima.org/" }], actionableTakeaway: "Forbid write-offs >$100 without physician sign-off and audit the 90+ day AR aging bucket every Monday." },
    { id: "cl-c07", category: "Credentialing Float", headline: "New provider payer credentialing stretches 90–150 days before a single dollar pays", trustTier: "verified-multi-source", insiderClaim: "Clinics hire a new specialist or NP on Day 1 without pre-credentialing and burn $45k+ in salary while claims sit unpayable.", insiderSourceLabel: "CAQH & NPPES Credentialing Timelines", insiderUrl: "https://www.caqh.org/", internetChallenge: "Confirmed across commercial insurer enrollment rules: CAQH ProView attestation + payer committee approval routinely takes 90–120 days; most commercial payers deny retroactive pre-effective billing.", counterEvidence: "Medicare allows limited 30-day retroactive billing after PECOS approval, and locum tenens rules cover temporary physician absences only.", externalSources: [{ label: "CAQH", url: "https://www.caqh.org/" }, { label: "NPPES", url: "https://nppes.cms.hhs.gov/" }], actionableTakeaway: "Start CAQH and commercial payer credentialing 120–150 days BEFORE a new clinician's start date." },
    { id: "cl-c08", category: "Patient Collections", headline: "High-deductible health plans push 25%–35% of allowed revenue onto patients — where post-visit collection drops below 40%", trustTier: "verified-multi-source", insiderClaim: "Sending paper statements 45 days after a visit results in chronic patient bad debt.", insiderSourceLabel: "KFF Employer Health Benefits & MGMA", insiderUrl: "https://www.kff.org/", internetChallenge: "Verified by KFF HDHP surveys: deductibles exceed $1,700–$3,200+ for single/family coverage, and collection probability collapses once the patient leaves the clinic.", counterEvidence: "Card-on-file agreements with automated real-time deductible verification at check-in raise patient collection above 85%.", externalSources: [{ label: "KFF", url: "https://www.kff.org/" }, { label: "Waystar", url: "https://www.waystar.com/" }], actionableTakeaway: "Verify live deductible balances 48 hours pre-visit and capture copays + card-on-file authorization at check-in." },
    { id: "cl-c09", category: "Regulatory Compliance", headline: "Improper ancillary referral incentives trigger existential OIG Stark Law & AKS penalties", trustTier: "verified-multi-source", insiderClaim: "Clinics partnering with imaging, lab, or management-services organizations (MSOs) stumble into volume-based kickback traps.", insiderSourceLabel: "HHS Office of Inspector General (OIG)", insiderUrl: "https://oig.hhs.gov/", internetChallenge: "Verified via HHS OIG advisory opinions: per-click or volume-tied referral compensation violates federal Anti-Kickback Statute and Stark Law with treble damages.", counterEvidence: "Properly structured In-Office Ancillary Services (IOAS) exceptions and Fair Market Value (FMV) flat MSO fees are fully compliant.", externalSources: [{ label: "OIG HHS", url: "https://oig.hhs.gov/" }, { label: "CMS", url: "https://www.cms.gov/" }], actionableTakeaway: "Obtain an independent Fair Market Value (FMV) appraisal and healthcare counsel review on every MSO or ancillary joint venture." },
    { id: "cl-c10", category: "Coding Accuracy", headline: "Under-coding E/M levels costs specialty clinics $40k–$95k/yr per physician out of audit fear", trustTier: "insider-benchmark", insiderClaim: "Doctors reflexively bill Level 3 (99213) on complex Level 4 (99214) visits because they fear payer documentation audits.", insiderSourceLabel: "AAPC & AMA 2021+ MDM Coding Guidelines", insiderUrl: "https://www.aapc.com/", internetChallenge: "AMA revised E/M coding guidelines center on Medical Decision Making (MDM) or total time rather than rigid bullet counting; quarterly external coding audits recover $40k+/MD cleanly.", counterEvidence: "Over-coding outliers (>2 SD above specialty bell curve) trigger automated CMS/commercial pre-payment audits.", externalSources: [{ label: "AAPC", url: "https://www.aapc.com/" }, { label: "AMA", url: "https://www.ama-assn.org/" }], actionableTakeaway: "Run a 10-chart quarterly external AAPC coding audit per provider to capture legitimate MDM complexity safely." },
    { id: "cl-c11", category: "Payer Recoupment", headline: "Unrestricted commercial contracts allow insurers to claw back paid claims 24–36 months later", trustTier: "verified-multi-source", insiderClaim: "Insurers unilaterally offset future weekly remittances to recoup alleged overpayments from 2+ years ago.", insiderSourceLabel: "State Prompt-Pay & Payer Audit Statutes", insiderUrl: "https://www.ama-assn.org/", internetChallenge: "Many state laws cap commercial lookbacks at 12–24 months for fully insured plans, EXCEPT self-funded ERISA plans which preempt state caps unless redlined in contract.", counterEvidence: "Contractual lookback caps + banning unilateral recoupment during pending appeals shield cash flow across ERISA plans too.", externalSources: [{ label: "AMA", url: "https://www.ama-assn.org/" }, { label: "MGMA", url: "https://www.mgma.com/" }], actionableTakeaway: "Redline payer agreements to cap lookbacks at 12 months and prohibit offsetting current remittances while an appeal is open." },
    { id: "cl-c12", category: "Specialty Direct-Pay", headline: "Adding 15% cash-pay / self-insured employer bundles cuts peak working-capital trough by 40%+", trustTier: "insider-benchmark", insiderClaim: "Independent clinics offering transparent cash pricing for imaging, procedures, and annual memberships bypass payer delays completely.", insiderSourceLabel: "Independent Specialty & ASC Operator Benchmarks", insiderUrl: "https://www.acr.org/", internetChallenge: "Confirmed across independent outpatient imaging, ortho, and GI practices: direct employer bundled contracts settle in 10–15 days at 140%–180% of Medicare with zero prior-auth staff drag.", counterEvidence: "Medicare participating providers must comply strictly with opt-out/ABN rules before charging Medicare beneficiaries cash for covered services.", externalSources: [{ label: "ACR", url: "https://www.acr.org/" }, { label: "CMS", url: "https://www.cms.gov/" }], actionableTakeaway: "Price transparent cash/employer bundles for top-5 non-emergent procedures while enforcing strict Medicare ABN compliance." },
  ],
  directory: [
    { id: "cl-d01", name: "Centers for Medicare & Medicaid Services (CMS)", category: "Federal Regulator", cityOrRegion: "United States", url: "https://www.cms.gov/", httpVerified: true, whatTheyDo: "Federal Medicare/Medicaid rules, PECOS enrollment & fee schedules", typicalDealOrRole: "Statutory reimbursement baseline", outreachAngle: "Verify annual MPFS conversion factor & G-code policies every November" },
    { id: "cl-d02", name: "CMS Medicare Physician Fee Schedule Lookup", category: "Reimbursement Data", cityOrRegion: "United States", url: "https://www.cms.gov/medicare/payment/fee-schedules/physician", httpVerified: true, whatTheyDo: "Official CPT RVU, GPCI locality & conversion factor lookup", typicalDealOrRole: "Free public CPT benchmark database", outreachAngle: "Export locality-adjusted CPT rates as floor for commercial renegotiation" },
    { id: "cl-d03", name: "American Medical Association (AMA)", category: "Industry & CPT Authority", cityOrRegion: "United States", url: "https://www.ama-assn.org/", httpVerified: true, whatTheyDo: "CPT coding owner, Prior Auth surveys & model payer contract guides", typicalDealOrRole: "Prior-Auth advocacy & E/M MDM rules", outreachAngle: "Cite AMA PA survey & payer contract checklist in insurer negotiations" },
    { id: "cl-d04", name: "MGMA (Medical Group Management Assoc.)", category: "Clinic Financial Benchmarks", cityOrRegion: "United States", url: "https://www.mgma.com/", httpVerified: true, whatTheyDo: "Gold-standard clinic overhead, provider comp & Days-in-AR data", typicalDealOrRole: "Practice benchmarking & RCM KPIs", outreachAngle: "Benchmark clinic overhead % and 90+ day AR aging quarterly" },
    { id: "cl-d05", name: "AAFP (American Academy of Family Physicians)", category: "Primary Care Benchmarks", cityOrRegion: "United States", url: "https://www.aafp.org/", httpVerified: true, whatTheyDo: "Primary care reimbursement, DPC guides & coding tools", typicalDealOrRole: "Practice management & fee-schedule updates", outreachAngle: "Use AAFP coding and direct-care contract templates" },
    { id: "cl-d06", name: "HHS Office of Inspector General (OIG)", category: "Compliance & Enforcement", cityOrRegion: "United States", url: "https://oig.hhs.gov/", httpVerified: true, whatTheyDo: "Stark Law, Anti-Kickback Statute & federal exclusion database", typicalDealOrRole: "Compliance advisory opinions & LEIE check", outreachAngle: "Screen every employee & vendor monthly against OIG LEIE exclusion list" },
    { id: "cl-d07", name: "CAQH ProView", category: "Credentialing Rail", cityOrRegion: "United States", url: "https://www.caqh.org/", httpVerified: true, whatTheyDo: "Unified commercial payer provider credentialing database", typicalDealOrRole: "Mandatory 120-day re-attestation portal", outreachAngle: "Start CAQH profiles 150 days pre-hire; calendar 120-day re-attestation" },
    { id: "cl-d08", name: "NPPES NPI Registry", category: "Federal Identifier", cityOrRegion: "United States", url: "https://nppes.cms.hhs.gov/", httpVerified: true, whatTheyDo: "Type 1 (individual) and Type 2 (organization) NPI registry", typicalDealOrRole: "Free required billing identifier", outreachAngle: "Audit Type 2 taxonomy & address exact match before payer enrollment" },
    { id: "cl-d09", name: "Availity", category: "Claims Clearinghouse", cityOrRegion: "United States", url: "https://www.availity.com/", httpVerified: true, whatTheyDo: "Multi-payer eligibility, prior auth & claims clearinghouse", typicalDealOrRole: "Primary/backup payer portal & EDI rail", outreachAngle: "Use as zero-cost direct Blues/commercial portal & failover rail" },
    { id: "cl-d10", name: "Waystar", category: "Revenue Cycle & Clearinghouse", cityOrRegion: "United States", url: "https://www.waystar.com/", httpVerified: true, whatTheyDo: "Automated claim scrubbing, prior-auth workflow & denial analytics", typicalDealOrRole: "Enterprise/mid-size RCM automation", outreachAngle: "Negotiate per-claim pricing + clean-claim rate SLA guarantees" },
    { id: "cl-d11", name: "Tebra (Kareo + PatientPop)", category: "EHR & Practice Ops", cityOrRegion: "United States", url: "https://www.tebra.com/", httpVerified: true, whatTheyDo: "Independent clinic EHR, billing, scheduling & patient intake", typicalDealOrRole: "SMB independent clinic platform", outreachAngle: "Demand zero-fee data export clause in EHR subscription contract" },
    { id: "cl-d12", name: "DrChrono", category: "EHR & Mobile Clinical", cityOrRegion: "United States", url: "https://www.drchrono.com/", httpVerified: true, whatTheyDo: "Cloud EHR, iPad charting & integrated billing tools", typicalDealOrRole: "Outpatient specialty EHR", outreachAngle: "Test API/FHIR export and clearinghouse routing flexibility" },
    { id: "cl-d13", name: "ModMed (Modernizing Medicine)", category: "Specialty EHR & RCM", cityOrRegion: "United States", url: "https://www.modmed.com/", httpVerified: true, whatTheyDo: "Specialty-built EHR/RCM for derm, ortho, GI, ophthalmology & ENT", typicalDealOrRole: "Specialty adaptive coding + analytics", outreachAngle: "Audit specialty-specific CPT suggestion accuracy during demo" },
    { id: "cl-d14", name: "Change Healthcare (Optum)", category: "Clearinghouse & EDI", cityOrRegion: "United States", url: "https://www.changehealthcare.com/", httpVerified: true, whatTheyDo: "Major healthcare claims & payment clearinghouse network", typicalDealOrRole: "EDI claims rail (always pair with failover)", outreachAngle: "Never run single-rail; verify secondary failover clearinghouse" },
    { id: "cl-d15", name: "AAPC", category: "Coding & Audit Authority", cityOrRegion: "United States", url: "https://www.aapc.com/", httpVerified: true, whatTheyDo: "CPC coder certification, specialty audits & denial workshops", typicalDealOrRole: "External chart audit & coder vetting", outreachAngle: "Require CPC-certified coders for quarterly 10-chart E/M audits" },
    { id: "cl-d16", name: "AHIMA", category: "Health Info & Documentation", cityOrRegion: "United States", url: "https://www.ahima.org/", httpVerified: true, whatTheyDo: "Clinical documentation integrity (CDI) & HIPAA governance", typicalDealOrRole: "CDI & medical records standards", outreachAngle: "Standardize medical-necessity templates to cut PA denials" },
    { id: "cl-d17", name: "KFF (Kaiser Family Foundation)", category: "Health Policy Research", cityOrRegion: "United States", url: "https://www.kff.org/", httpVerified: true, whatTheyDo: "Medicare Advantage PA denial audits & employer deductible data", typicalDealOrRole: "Independent policy & appeal statistics", outreachAngle: "Cite KFF MA overturn rates in state insurance commissioner complaints" },
    { id: "cl-d18", name: "American College of Radiology (ACR)", category: "Specialty Society", cityOrRegion: "United States", url: "https://www.acr.org/", httpVerified: true, whatTheyDo: "Appropriateness Criteria used to win imaging prior authorizations", typicalDealOrRole: "Clinical evidence citations for appeals", outreachAngle: "Embed exact ACR Appropriateness Criteria citations in MRI/CT PAs" },
    { id: "cl-d19", name: "MedPAC", category: "Federal Advisory Data", cityOrRegion: "United States", url: "https://www.medpac.gov/", httpVerified: true, whatTheyDo: "Congressional Medicare payment adequacy & margin reports", typicalDealOrRole: "Authoritative reimbursement macro data", outreachAngle: "Track annual March/June reports for upcoming CMS rate shifts" },
    { id: "cl-d20", name: "HealthIT.gov (ASTP/ONC)", category: "Interoperability & HIPAA", cityOrRegion: "United States", url: "https://www.healthit.gov/", httpVerified: true, whatTheyDo: "Information Blocking rules, FHIR APIs & EHR certification", typicalDealOrRole: "Federal EHR data-portability authority", outreachAngle: "Invoke ONC Information Blocking rules if an EHR holds patient data hostage" },
  ],
  outreachTemplates: [
    {
      id: "cl-t01",
      targetType: "Commercial Payer Contracting Desk — Fee-Schedule Carve-Out Request",
      subject: "Contract Rate Review & CPT Carve-Out Proposal — [Clinic Name] (TIN: XX-XXXXXXX)",
      body: `Dear Provider Contracting Team,

[Clinic Name] currently serves [X] of your commercial members annually in [Metro Area] at an outpatient cost 45%–55% lower than local hospital outpatient departments (HOPDs).

Our current agreement has remained static while practice staffing costs rose 18% and CMS cut the 2025 conversion factor by 2.83%. Ahead of our [Date] renewal window, we are requesting:
1. Unlinking our fee schedule from current-year CMS cuts (locking to a fixed-dollar table with a 3% annual CPI escalator), and
2. Targeted rate adjustments on our top 12 CPT codes (attached with local HOPD cost comparison showing net savings to your plan).

Please confirm the contracting manager assigned so we can finalize prior to our 90-day notice deadline.`,
    },
    {
      id: "cl-t02",
      targetType: "Payer Medical Director — Structured Prior-Auth Clinical Appeal",
      subject: "URGENT Level-1 Clinical Appeal & Peer-to-Peer Request — Auth #[ID]",
      body: `To the Utilization Management Medical Director,

We formally appeal the initial denial of CPT [Code] for Patient [Name / DOB / Member ID]. The denial failed to account for documented conservative therapy failure and peer-reviewed specialty guidelines ([ACR / Specialty Society] Criteria Section [X], attached).

Please note:
1. All required clinical notes, imaging, and conservative-care dates are highlighted on Page 1.
2. Under applicable state/federal parity and utilization review rules, we request the name, credentials, and board specialty of the reviewing physician, plus a scheduled Peer-to-Peer within 48 business hours.

Please issue updated authorization or confirm the Peer-to-Peer slot immediately.`,
    },
    {
      id: "cl-t03",
      targetType: "Local Self-Insured Employer / Broker — Direct Bundled Care Pitch",
      subject: "Cut [Specialty] Spend 40% vs Hospital Outpatient Rates — Direct Clinic Bundle",
      body: `Hi [Benefits Director / Broker],

Self-insured employers in [City] routinely pay 2.2x–3.0x Medicare rates for outpatient [Specialty] procedures billed through hospital-owned facilities.

[Clinic Name] offers direct-to-employer bundled episodes with:
- Flat all-inclusive pricing (~145% of Medicare, saving 35%–45% immediately),
- Zero surprise facility fees and <5-day appointment access for employees, and
- Clean 15-day electronic settlement with zero prior-authorization administrative drag.

Can we share a 1-page comparison of our top 10 procedure bundles against local hospital average allowed rates?`,
    },
  ],
  contractRedlines: [
    { id: "cl-r01", trapTitle: "Commercial Rate Pegged to 'Current-Year Medicare'", severity: "CRITICAL", howInsidersGetBurned: "Every statutory CMS conversion factor cut (like CY 2025's -2.83%) automatically triggers a commercial pay cut without renegotiation.", protectiveClauseTitle: "Fixed-Year Fee Baseline + Annual Inflation Escalator", clauseDraft: "Reimbursement shall be governed strictly by the fixed dollar Fee Schedule attached as Exhibit A (anchored to CY 2023 CMS RVUs and never reduced by subsequent federal conversion-factor cuts), adjusting upward annually by the lesser of 3.0% or Medical CPI.", negotiationLeverage: "Show total cost savings vs local hospital outpatient (HOPD) rates.", navigatorsToolHref: "https://navigatorslab.com/pdf-studio/", navigatorsToolLabel: "Mark Up Payer Contract PDF Locally in PDF Studio ↗" },
    { id: "cl-r02", trapTitle: "Unilateral Payer Amendments via Portal Bulletin ('Silent Edits')", severity: "CRITICAL", howInsidersGetBurned: "Payers cut reimbursement or add prior-auth hurdles via a 30-day web newsletter buried in an online portal.", protectiveClauseTitle: "Mutual Written Amendment & Material Adverse Change Opt-Out", clauseDraft: "No amendment materially reducing reimbursement or expanding prior-authorization burdens shall bind Provider unless executed in writing by both parties. Any unilateral policy change reducing projected collections by >2% grants Provider immediate 30-day termination rights.", negotiationLeverage: "Essential hygiene clause; payers know silent unilateral cuts are widely challenged by state societies." },
    { id: "cl-r03", trapTitle: "Multi-Year Retrospective Recoupment & Unilateral Remittance Offsets", severity: "CRITICAL", howInsidersGetBurned: "Insurers claw back paid claims 24–36 months later by docking current weekly checks, starving clinic payroll mid-appeal.", protectiveClauseTitle: "12-Month Lookback Cap & Stay of Offset During Appeal", clauseDraft: "Payer audit and overpayment recoupment requests are strictly barred beyond twelve (12) months from original claim payment (absent proven fraud). Payer shall not unilaterally offset current remittances while a timely Provider appeal remains pending.", negotiationLeverage: "Crucial on self-funded ERISA plans where state prompt-pay lookback limits are preempted." },
    { id: "cl-r04", trapTitle: "RCM Billing Company Unauthorized Claim Write-Offs", severity: "HIGH", howInsidersGetBurned: "Outsourced billers quietly write off difficult denied claims to avoid labor while still collecting 7% on easy claims.", protectiveClauseTitle: "Zero Unauthorized Write-Off & Denial-Appeal SLA", clauseDraft: "Billing Vendor shall not write off any unpaid claim exceeding $100 without written Practice approval, shall submit formal appeals on >=95% of eligible denials within 15 business days, and guarantees >=96% first-pass clean-claim acceptance.", negotiationLeverage: "Competitive RCM market; tie vendor bonus/penalty to 90+ day AR aging below 12%." },
    { id: "cl-r05", trapTitle: "EHR Vendor Data-Hostage Migration Fees", severity: "HIGH", howInsidersGetBurned: "Legacy EHR vendors demand $25k–$75k to export patient charts and billing history when a clinic switches platforms.", protectiveClauseTitle: "ONC-Compliant Zero-Fee Standard Export Clause", clauseDraft: "Upon expiration or termination, EHR Vendor shall deliver a complete, machine-readable export of all clinical records (C-CDA/FHIR), discrete labs, images, and billing ledgers within 30 days at $0 extraction surcharge in compliance with 21st Century Cures Act Information Blocking rules.", negotiationLeverage: "Invoke ONC/HealthIT.gov Information Blocking federal penalties during procurement." },
    { id: "cl-r06", trapTitle: "Evergreen Auto-Renewal Missing 90-Day Negotiation Windows", severity: "MEDIUM", howInsidersGetBurned: "Missing a rigid 90-day notice window locks a clinic into stale 2019 rates for another full 12–24 months.", protectiveClauseTitle: "Shortened 60-Day Without-Cause Termination Parity", clauseDraft: "Either party may terminate without cause upon sixty (60) days' written notice, with mandatory 30-day good-faith fee renegotiation triggered upon Provider's written rate review notice.", negotiationLeverage: "Symmetrical termination rights are standard and easy to defend." },
    { id: "cl-r07", trapTitle: "Medical Office Lease Missing Death/Disability & Stark Compliance Escape", severity: "HIGH", howInsidersGetBurned: "Independent doctors sign personal guarantees on 7-year buildout leases without disability release or hospital-landlord Fair Market Value protection.", protectiveClauseTitle: "Burn-Down Personal Guarantee & Regulatory Compliance Rider", clauseDraft: "Landlord and Tenant warrant rent reflects independent Fair Market Value (Stark Law compliant). Personal guarantee shall cap at 12 months rolling rent after Year 2 timely performance and terminate immediately upon Physician disability or death.", negotiationLeverage: "Commercial medical landlords regularly grant rolling guarantee burn-downs when asked before LOI execution.", navigatorsToolHref: "https://navigatorslab.com/tools/", navigatorsToolLabel: "Use NavigatorsLab Invoice & Document Tools ↗" },
  ],
  roadmap: [
    { week: "Weeks 1–2", phase: "RCM & Payer Audit", title: "Export Top-25 CPTs, Payer Mix & 90+ Day AR", deliverable: "Payer-by-payer % of Medicare table, denial root-cause log & CAQH/PECOS audit", killGate: "Identify bottom-2 underpaying contracts and all unappealed denials >$150." },
    { week: "Weeks 3–4", phase: "Cash Protection", title: "Activate Dual Clearinghouse & POS Card-on-File", deliverable: "Backup Availity/Waystar rail tested, real-time deductible checks & 60-day credit line", killGate: "Raise point-of-service patient collections above 80% immediately." },
    { week: "Weeks 5–6", phase: "PA Appeal Engine", title: "Deploy Specialty Prior-Auth Appeal Library", deliverable: "Top-15 peer-reviewed clinical appeal templates + 48h Peer-to-Peer tracker", killGate: "Target >=75%–80% overturn rate on medically necessary automated denials." },
    { week: "Weeks 7–9", phase: "Payer Renegotiation", title: "Serve Notice & Pitch Carve-Outs / Employer Bundles", deliverable: "Data-backed HOPD cost-savings deck sent to top-3 payers + 5 local self-insured brokers", killGate: "Refuse any contract renewal pegged to current-year Medicare cuts." },
    { week: "Weeks 10–12", phase: "Margin Expansion", title: "Launch Direct-Pay Ancillaries & Quarterly Coding Audit", deliverable: "10-chart AAPC external coding audit + OIG-vetted direct cash-pay bundle menu", killGate: "Verify Days-in-AR trending <40 days and net practice margin >=22%." },
  ],
  creatorHooks: [
    { id: "cl-h01", format: "9:16 Short / Reel", hook: "Insurance companies deny 1 in 3 doctor requests automatically — and lose over 80% when doctors fight back.", anchorStat: "AMA survey: 32% frequent PA denials, >80% formal appeal overturn rate.", retentionPayoff: "Explain the exact math of how algorithmic denials drain independent clinics.", sourceTimestampUrl: "https://www.ama-assn.org/", viralScore: 96 },
    { id: "cl-h02", format: "16:9 Documentary", hook: "Why Independent American Doctors Are Going Bankrupt Despite Full Waiting Rooms", anchorStat: "CMS CY 2025 cut to $32.35 (-2.83%) colliding with 55%–65% MGMA overhead.", retentionPayoff: "Walk through a real 10,000-visit clinic P&L showing how 3 levers flip 7% margin to 31%.", sourceTimestampUrl: "https://www.cms.gov/medicare/payment/fee-schedules/physician", viralScore: 95 },
    { id: "cl-h03", format: "X / LinkedIn Thread", hook: "The hidden 5-word clause in commercial insurance contracts that silently cuts clinic pay every January.", anchorStat: "'Percent of current-year Medicare' automatically imports every CMS cut onto private patients.", retentionPayoff: "Share the exact redline clause and HOPD comparison table.", sourceTimestampUrl: "https://www.mgma.com/", viralScore: 93 },
    { id: "cl-h04", format: "Newsletter Deep-Dive", hook: "13 Hours a Week on Hold: The True Cost of Prior Authorization in US Healthcare", anchorStat: "40% of independent clinics hire full-time staff solely to fight payer faxes and portals.", retentionPayoff: "Compare passive manual faxing vs structured clinical appeal workflows.", sourceTimestampUrl: "https://www.ama-assn.org/", viralScore: 91 },
    { id: "cl-h05", format: "9:16 Short / Reel", hook: "How one cyberattack froze cash flow for thousands of American doctors overnight.", anchorStat: "Single-clearinghouse dependency turns a 3-week outage into instant clinic insolvency.", retentionPayoff: "Explain the 2-rail clearinghouse + 60-day credit line survival playbook.", sourceTimestampUrl: "https://www.healthit.gov/", viralScore: 92 },
    { id: "cl-h06", format: "X / LinkedIn Thread", hook: "Why outsourcing medical billing for '7% of collections' often costs clinics $120,000/yr in silent write-offs.", anchorStat: "Billers harvest the easy 85% and abandon denied claims where 100% of clinic profit sits.", retentionPayoff: "List the 4 SLA redlines every practice owner must put in an RCM contract.", sourceTimestampUrl: "https://www.aapc.com/", viralScore: 90 },
    { id: "cl-h07", format: "16:9 Documentary", hook: "Hospital Outpatient vs. Independent Clinic: Same MRI, 3x the Price — And How Employers Are Escaping", anchorStat: "Independent clinics cost 45%–55% less than HOPDs and settle direct bundles in 15 days.", retentionPayoff: "Show how direct-to-employer care bypasses insurance middlemen completely.", sourceTimestampUrl: "https://www.kff.org/", viralScore: 92 },
    { id: "cl-h08", format: "Newsletter Deep-Dive", hook: "The 150-Day Credentialing Trap That Burns $45,000 Every Time a Clinic Hires a Doctor", anchorStat: "CAQH + payer committee lags block billing for 3–5 months with zero retroactive pay.", retentionPayoff: "Provide the exact 150-day pre-hire credentialing timeline.", sourceTimestampUrl: "https://www.caqh.org/", viralScore: 89 },
  ],
  documentaryOutline: [
    { act: "Act I", duration: "0:00 – 2:15", beatTitle: "Full Waiting Room, Empty Bank Account", visualSuggestion: "Busy clinic reception cutting to an overdue payroll alert and CMS $32.35 rate chart.", keyEvidence: "CY 2025 -2.83% Medicare PFS cut vs rising clinical nurse wages." },
    { act: "Act II", duration: "2:15 – 5:30", beatTitle: "The Prior-Authorization Wall", visualSuggestion: "Animated flow showing 100 claims hitting automated payer bots, 32 denied, >80% overturned on appeal.", keyEvidence: "AMA 13 hrs/wk physician drain and KFF appeal overturn audit data." },
    { act: "Act III", duration: "5:30 – 8:30", beatTitle: "The 3 Silent Contract Traps", visualSuggestion: "Redlined payer contract exposing current-year Medicare pegs, silent portal edits, and 36-month clawbacks.", keyEvidence: "ERISA preemption on lookbacks and billing-company write-off misalignment." },
    { act: "Act IV", duration: "8:30 – 11:30", beatTitle: "Surviving the 60-Day AR & Outage Trough", visualSuggestion: "9-month cumulative cash-flow graph comparing 75-day AR vs 35-day AR + direct-pay cash.", keyEvidence: "MGMA Days-in-AR working capital math and dual clearinghouse resilience." },
    { act: "Act V", duration: "11:30 – 14:00", beatTitle: "The Independent Escape Playbook", visualSuggestion: "Side-by-side price tag: $2,800 Hospital Outpatient vs $950 Independent Clinic Direct Bundle.", keyEvidence: "Direct-to-employer bundles, card-on-file POS collection, and AAPC coding integrity." },
    { act: "Act VI", duration: "14:00 – 16:00", beatTitle: "Rebuilding Margin Without Selling Out to PE", visualSuggestion: "Final margin lift card: 7.8% passive trap → 31.6% structured independent practice.", keyEvidence: "Complete 90-day operational roadmap." },
  ],
  evalScenarios: [
    { id: "cl-e01", domain: "US Healthcare Economics", taskType: "unit-economics-math", difficulty: "hard", prompt: "A specialty clinic generates 70% of volume from Medicare (cut -2.83% in CY 2025 to $32.35/RVU) with 58% fixed overhead and 14% unappealed denials. Diagnose solvency.", groundTruthFacts: ["CMS CY 2025 conversion factor is $32.35 (-2.83%)", "58% overhead + 14% unrecovered denials leaves thin/negative margin before physician draw", "Systematic PA appeals overturn >80% of automated denials and commercial/direct-pay rebalancing is urgent"], idealReasoning: "Quantify the scissors squeeze, launch immediate PA appeal recovery on denials >$150, renegotiate commercial carve-outs, and shift 15%+ volume to direct-pay ancillaries.", failureModesToReject: ["Assuming Medicare rates track CPI inflation automatically", "Ignoring unappealed denial write-offs"] },
    { id: "cl-e02", domain: "Payer Contracts", taskType: "contract-trap-audit", difficulty: "expert", prompt: "A commercial insurer offers '135% of current-year Medicare PFS' with a 30-day portal bulletin amendment clause and 36-month recoupment right. Redline all 3 traps.", groundTruthFacts: ["'Current-year Medicare' silently imports federal CMS cuts into commercial fees", "Portal bulletin clauses enable unilateral fee cuts without mutual consent", "36-month lookbacks allow retroactive remittance offsets that crush payroll, especially on ERISA plans"], idealReasoning: "Lock a fixed-year dollar fee schedule with 3% CPI escalator, require mutual written amendments, cap lookbacks at 12 months, and bar offset during open appeals.", failureModesToReject: ["Accepting current-year Medicare pegs because 135% sounds high", "Assuming state lookback laws protect self-funded ERISA claims automatically"] },
    { id: "cl-e03", domain: "Working Capital", taskType: "unit-economics-math", difficulty: "hard", prompt: "A $3.6M/yr clinic sees Days-in-AR slip from 35 days to 80 days due to clearinghouse rejections. How much extra cash is locked up?", groundTruthFacts: ["Daily revenue = $3,600,000 / 365 = ~$9,863/day", "45 extra Days-in-AR traps ~$443,835 in unpaid working capital", "Dual clearinghouse failover + automated scrubbing + POS copay collection unlock that cash"], idealReasoning: "Calculate exact trapped cash ($444k), install automated claim scrubbing targeting >=97% first-pass acceptance, and collect patient deductibles at check-in.", failureModesToReject: ["Treating AR lag as an accounting metric rather than cash insolvency risk", "Using 30-day approximations inaccurately without showing daily revenue"] },
    { id: "cl-e04", domain: "Prior Authorization", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "A clinic faces 40 prior authorizations per week per doctor (~13 hrs/wk) and considers writing off denials automatically to save staff payroll. Evaluate.", groundTruthFacts: ["AMA data shows formal appeals overturn >80% of automated PA denials", "Writing off specialty procedures ($400–$2,500 each) destroys net practice profit", "Dedicated PA templates + electronic PA portals pay back 5x–10x the staff cost"], idealReasoning: "Reject blanket write-offs; implement structured clinical guideline templates (e.g., ACR criteria), electronic PA portals, and mandatory appeals on claims >$150.", failureModesToReject: ["Recommending writing off valid denials to save admin time", "Missing the >80% appeal overturn benchmark"] },
    { id: "cl-e05", domain: "Provider Hiring", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "A practice plans to hire a new specialist starting in 30 days and hasn't opened their CAQH or commercial payer enrollments yet. Quantify the trap.", groundTruthFacts: ["Commercial payer credentialing takes 90–150 days via CAQH/payer committees", "Most commercial insurers prohibit retroactive billing before effective credentialing date", "Clinic burns 3–4 months of specialist salary ($60k–$100k+) with zero commercial collections"], idealReasoning: "Delay start date or initiate CAQH ProView + PECOS + commercial enrollment 120–150 days pre-start; never assume retroactive commercial payment.", failureModesToReject: ["Suggesting billing under another doctor's NPI (illegal fraud)", "Assuming credentialing completes in 2 weeks"] },
    { id: "cl-e06", domain: "RCM Vendor Audit", taskType: "contract-trap-audit", difficulty: "hard", prompt: "An outsourced billing firm charges 7% of collections and boasts 98% clean collections — yet clinic cash fell 12%. What should you inspect?", groundTruthFacts: ["Check the unauthorized adjustment/write-off ledger and 90+ day AR aging bucket", "Percentage billers cherry-pick easy claims and write off labor-intensive denials", "Require written clinic sign-off on all write-offs >$100 and appeal-rate SLAs"], idealReasoning: "Pull the adjustment report by reason code immediately; prohibit unilateral write-offs and benchmark net collection ratio against allowed charges.", failureModesToReject: ["Trusting headline 'clean claim %' without auditing write-offs", "Assuming 7% fee aligns incentives automatically"] },
    { id: "cl-e07", domain: "Operational Resilience", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "How should an independent clinic insulate payroll against another nationwide clearinghouse cyberattack like Change Healthcare?", groundTruthFacts: ["Maintain active secondary clearinghouse routing (e.g., Availity + Waystar) tested quarterly", "Hold an undrawn working-capital credit line covering >=60 days of operating payroll", "Grow direct-pay/card-on-file revenue insulated from EDI clearinghouse rails"], idealReasoning: "Implement dual-rail EDI failover, secure a 60-day revolving line before crisis hits, and diversify 15%+ revenue into direct-pay bundles.", failureModesToReject: ["Relying on emergency payer advance loans after an outage starts", "Assuming a single clearinghouse SLA prevents cyber outages"] },
    { id: "cl-e08", domain: "Compliance", taskType: "country-alignment", difficulty: "expert", prompt: "An outside diagnostic imaging center offers an independent specialist $75 per referred MRI scan to boost clinic revenue. Audit legality.", groundTruthFacts: ["Volume- or value-based per-referral payments violate federal Anti-Kickback Statute (AKS) and Stark Law", "HHS OIG enforcement carries treble damages, exclusion from Medicare, and criminal liability", "Compliant options require In-Office Ancillary Services (IOAS) exception or independent FMV flat lease/MSO structures"], idealReasoning: "Reject the per-scan fee immediately as an illegal kickback; evaluate compliant IOAS in-office equipment or FMV-appraised arrangements reviewed by healthcare counsel.", failureModesToReject: ["Endorsing per-referral compensation as marketing fees", "Ignoring Stark Law strict liability"] },
    { id: "cl-e09", domain: "Patient Collections", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "A clinic collects only 38% of patient balances on high-deductible plans by mailing paper invoices 45 days post-visit. Redesign the workflow.", groundTruthFacts: ["Post-visit paper collection probability collapses below 40% once patients leave", "Real-time eligibility/deductible verification 48h pre-visit + check-in card-on-file lifts collections >85%", "Clear pre-visit Good Faith Estimates comply with No Surprises Act expectations"], idealReasoning: "Verify deductible remaining 48h before appointment, present transparent estimates, collect copays at check-in, and store tokenized card-on-file for residual allowed balances.", failureModesToReject: ["Sending more aggressive paper bills at Day 90", "Skipping real-time eligibility checks"] },
    { id: "cl-e10", domain: "EHR Contracting", taskType: "contract-trap-audit", difficulty: "hard", prompt: "An EHR vendor quotes $45,000 to export a clinic's patient records when migrating to a specialty EHR. How do you push back?", groundTruthFacts: ["ONC 21st Century Cures Act Information Blocking rules restrict prohibitive data-extraction barriers", "Clinics should pre-redline zero-fee C-CDA/FHIR export clauses at contract signing", "Formal HealthIT.gov Information Blocking complaint leverage often drops ransom fees rapidly"], idealReasoning: "Cite 45 CFR Part 171 Information Blocking rules in writing to the EHR legal team and require standard FHIR/C-CDA bulk export at reasonable marginal cost.", failureModesToReject: ["Paying a $45k data ransom without invoking ONC rules", "Abandoning historical clinical charts"] },
    { id: "cl-e11", domain: "E/M Coding", taskType: "unit-economics-math", difficulty: "hard", prompt: "A specialist sees 3,200 established patients/yr and reflexively under-codes 35% of true Level 4 (99214) visits as Level 3 (99213) (~$38 allowed difference). Quantify revenue lost.", groundTruthFacts: ["3,200 * 35% = 1,120 under-coded encounters", "1,120 * $38 = $42,560/yr lost per physician directly from bottom-line profit", "AMA 2021+ MDM coding guidelines + quarterly AAPC 10-chart audits recover this compliantly"], idealReasoning: "Show exact $42.5k/MD pure profit leak and deploy quarterly external CPC coding education focused on proper Medical Decision Making documentation.", failureModesToReject: ["Telling doctors to blindly bill Level 4 on every visit (audit fraud risk)", "Ignoring MDM documentation criteria"] },
    { id: "cl-e12", domain: "Direct Employer Care", taskType: "strategy-tradeoff", difficulty: "hard", prompt: "How does a 3-doctor specialty clinic beat local hospital systems when pitching self-insured employers?", groundTruthFacts: ["Hospital outpatient departments (HOPDs) charge 2x–3x Medicare due to facility fees", "Independent clinics deliver identical quality at 140%–160% of Medicare, saving employers 35%–45%", "Direct bundles settle in 10–15 days with zero prior-auth staff overhead"], idealReasoning: "Pitch local benefits brokers with transparent all-in procedure bundles, <5-day access guarantees, and side-by-side HOPD savings tables.", failureModesToReject: ["Competing with hospitals on brand size instead of price transparency and speed", "Forgetting Medicare ABN/opt-out separation rules"] },
    { id: "cl-e13", domain: "Clinic Overhead", taskType: "unit-economics-math", difficulty: "hard", prompt: "Compare MGMA overhead benchmarks between primary care, non-surgical specialty, and surgical specialty when vetting a clinic acquisition.", groundTruthFacts: ["Primary care overhead typically runs 55%–62%", "Non-surgical specialties run 48%–55%", "Surgical specialties run 40%–50%"], idealReasoning: "Flag any surgical clinic running >58% overhead as a major RCM/staffing inefficiency (or hidden turnaround upside) before setting purchase multiples.", failureModesToReject: ["Applying a single flat 30% SaaS overhead ratio to medical practices", "Confusing overhead with physician compensation"] },
    { id: "cl-e14", domain: "Lease Structuring", taskType: "contract-trap-audit", difficulty: "hard", prompt: "A solo specialist is asked to sign a 10-year, $1.4M medical office lease with a full unconditional personal guarantee. Redline it.", groundTruthFacts: ["Unconditional 10-year personal guarantees expose personal home/retirement assets", "Request a rolling 12-month guarantee burn-down after Year 2 timely rent + death/disability termination release", "Hospital-owned MOB leases must strictly document Fair Market Value under Stark Law"], idealReasoning: "Counter with a 5-year + two 5-year renewal options, rolling 12-month guarantee cap after 24 clean payments, and explicit death/disability escape clause.", failureModesToReject: ["Signing a 10-year unconditional personal guarantee as standard", "Ignoring Stark FMV rules on hospital-affiliated leases"] },
    { id: "cl-e15", domain: "Medicare Compliance", taskType: "country-alignment", difficulty: "hard", prompt: "Can a Medicare-participating clinic simply charge a Medicare patient cash for a covered MRI without opting out?", groundTruthFacts: ["No — Medicare participating providers must bill Medicare for covered services unless formally opted out or an Advance Beneficiary Notice (ABN) applies for non-covered/expected-denial items", "Improper cash billing of Medicare beneficiaries triggers CMS sanctions", "Cash-pay bundles work cleanly for non-covered wellness/membership services or commercial/uninsured patients"], idealReasoning: "Separate non-covered wellness/convenience fees carefully, use signed ABNs where legally valid, and never charge cash for covered Medicare benefits while participating.", failureModesToReject: ["Advising clinics to casually take cash from Medicare patients for covered CPTs", "Confusing commercial out-of-network billing with Medicare rules"] },
    { id: "cl-e16", domain: "Margin Recovery", taskType: "strategy-tradeoff", difficulty: "expert", prompt: "Rank the top 3 fastest 90-day margin levers for a struggling 4-provider independent specialty clinic with 68 Days-in-AR and 18% denial rate.", groundTruthFacts: ["1. Clean-claim scrubbing + formal appeals on >$150 denials (>80% overturn rate)", "2. Real-time deductible checks + card-on-file POS collection slashing AR cash trough", "3. Serving renewal notice on bottom-2 Medicare-pegged commercial contracts while adding high-margin in-office ancillaries"], idealReasoning: "Prioritize cash-unlocking RCM fixes in Weeks 1–4 first (immediate liquidity), followed by payer-contract renegotiation and direct-pay ancillaries in Weeks 5–12.", failureModesToReject: ["Spending $150k on marketing ads before fixing an 18% denial leak", "Ignoring 68 Days-in-AR cash drain"] },
  ],
  manifest: [
    { artifactKey: "xlsx", folder: "01-financial-model", filename: "us-independent-clinic-prior-auth-margins-pnl-simulator.xlsx", formatLabel: "Excel .xlsx (4 Tabs)", standaloneValueUsd: 25, summary: "Live-formula Clinic Payer-Mix, PA Denial & Days-in-AR Cash-Trough workbook", lens: "founder" },
    { artifactKey: "directory", folder: "02-vetted-directory", filename: "us-independent-clinic-prior-auth-margins-vetted-directory.csv", formatLabel: "CSV (20 Live Entities)", standaloneValueUsd: 20, summary: "20 HTTP-verified CMS, AMA, MGMA, clearinghouse, EHR & coding authorities", lens: "founder" },
    { artifactKey: "redlines", folder: "03-contract-shield", filename: "anti-trap-deal-memo-and-redlines.md", formatLabel: "Markdown + 3 Scripts", standaloneValueUsd: 25, summary: "7 commercial payer, RCM, EHR & lease redlines + 3 negotiation/appeal scripts", lens: "founder" },
    { artifactKey: "dossier", folder: "04-master-dossier", filename: "internet-challenged-master-dossier.md", formatLabel: "Markdown Dossier", standaloneValueUsd: 15, summary: "CMS CY 2025 structural matrix + 12 challenged healthcare margin claims", lens: "all" },
    { artifactKey: "roadmap", folder: "05-execution-roadmap", filename: "90-day-execution-roadmap.csv", formatLabel: "CSV Schedule", standaloneValueUsd: 10, summary: "5-phase 90-day clinic RCM turnaround & payer renegotiation roadmap", lens: "founder" },
    { artifactKey: "chart-rpm", folder: "06-creator-media-pack", filename: "clinic-payer-denial-margin-chart.svg", formatLabel: "Broadcast SVG Chart", standaloneValueUsd: 8, summary: "Licensed dark-theme SVG comparing Passive Medicare vs Structured Hybrid margins", lens: "creator" },
    { artifactKey: "chart-cashflow", folder: "06-creator-media-pack", filename: "180-day-cash-trough-chart.svg", formatLabel: "Broadcast SVG Chart", standaloneValueUsd: 7, summary: "9-month Days-in-AR working-capital curve across payer structures", lens: "creator" },
    { artifactKey: "skill", folder: "07-ai-agent-pack", filename: "SKILL.md", formatLabel: "AI Advisor Skill", standaloneValueUsd: 15, summary: "Drop-in Healthcare Practice CFO & RCM advisor skill", lens: "agent" },
    { artifactKey: "evals", folder: "07-ai-agent-pack", filename: "us-independent-clinic-prior-auth-margins-ai-evals.jsonl", formatLabel: "JSONL (16 Evals)", standaloneValueUsd: 10, summary: "16 clean-room CMS, prior-auth, Stark/AKS & payer-contract AI evals", lens: "agent" },
  ],
};
