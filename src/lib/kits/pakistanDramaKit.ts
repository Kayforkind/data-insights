import type { ExecutionKit } from "./types";

const RAFTAR_BASE = "https://www.youtube.com/watch?v=yZyp_OO99iA";

/**
 * Flagship Execution Operating Kit #1:
 * Pakistan Prime-Time Drama & Digital Studio Economics
 *
 * Grounded in:
 *  - Insider testimony: Raftar Now (yZyp_OO99iA, 92m, 16 chapters)
 *  - World Bank 2025 live Pakistan macro indicators (SP.POP.TOTL, NY.GDP.MKTP.CD,
 *    NY.GDP.PCAP.CD, FP.CPI.TOTL.ZG, IT.NET.USER.ZS, PA.NUS.FCRF)
 *  - Open-Internet regulatory, tax, and YouTube diaspora RPM cross-verification
 *    (PEMRA, FBR Section 153/236, SBP Raast/card penetration, Geo/ARY/Hum/Green/OTTs)
 */
export const PAKISTAN_DRAMA_KIT: ExecutionKit = {
  slug: "pakistan-drama-ott-studio-economics",
  badge: "Flagship Kit #1 · Live Prototype",
  title: "Pakistan Drama & Digital Studio Economics — Complete Execution Operating Kit",
  subtitle:
    "Internet-challenged production budgets, 180-day broadcaster cash-trough simulator, 22 verified buyers & regulators, anti-trap contract redlines, creator charts, and AI agent skill pack.",
  sector: "Media, Streaming & Creator Economics",
  jurisdiction: "Pakistan + Global Urdu/South-Asian Diaspora (UK, US, UAE, Canada)",
  completenessScore: 94,
  standaloneValueUsd: 125,
  launchPriceUsd: 19,
  updatedIso: "2026-12-04",
  heroThesis:
    "Producing a commercial 30-episode prime-time Pakistani drama costs PKR 8.4–12 crore ($300k–$430k USD) — roughly 1/25th of Western streaming drama costs — yet independent producers routinely go broke under traditional work-for-hire TV contracts due to 120–180 day channel payment delays and surrendered digital rights. The winning playbook exploits Pakistan's PKR cost arbitrage while retaining YouTube diaspora monetization ($5.50–$12.00 Tier-1 RPM vs. $0.15–$0.85 domestic RPM) and non-Urdu dubbing rights.",
  primaryInsiderSource: {
    title: "From Dar e Nijaat to Netflix (The Hidden Economics of Pakistan's Drama Industry)",
    channel: "Raftar Now",
    url: `${RAFTAR_BASE}&t=1776s`,
    durationLabel: "92 min (16 Chapters)",
    chaptersAnalyzed: 16,
  },
  newsDeltaKeywords: [
    "pakistan",
    "streaming",
    "netflix",
    "youtube",
    "creator",
    "media",
    "south asia",
    "entertainment",
    "dubbing",
    "rupee",
  ],
  countryProfile: {
    jurisdiction: "Pakistan (PAK)",
    regionLabel: "South Asia + UK / US / UAE / Canada Diaspora",
    currencyCode: "PKR",
    fxPerUsd: 281.14,
    summary:
      "Pakistan offers extraordinary scripted-production cost arbitrage (top writers, directors, and full crews operating in PKR at ~$9k–$14k/episode) paired with a massive 255M domestic audience and a high-CPM overseas diaspora. However, severe payment-rail friction (<5% credit-card recurring billing penetration), SBP FX restrictions, and concentrated broadcaster monopsony make domestic subscription OTTs mathematically brittle while turning ad-supported YouTube diaspora traffic into the highest-margin USD cash engine.",
    metrics: [
      {
        label: "Domestic Population",
        value: "255.2M",
        source: "World Bank (SP.POP.TOTL)",
        year: "2025",
        implication: "5th largest domestic audience globally, driving massive viral word-of-mouth velocity.",
      },
      {
        label: "GDP / Per Capita",
        value: "$407.3B / $1,596",
        source: "World Bank (NY.GDP.MKTP.CD)",
        year: "2025",
        implication: "Low domestic subscription ARPU (<$1.50/mo) limits pure SVOD payback.",
      },
      {
        label: "Official Exchange Rate",
        value: "281.14 PKR / USD",
        source: "World Bank / SBP (PA.NUS.FCRF)",
        year: "2025",
        implication: "Creates 20x–30x USD cost arbitrage for studio production vs. US/UK shoots.",
      },
      {
        label: "Internet Penetration",
        value: "57.3% (~146M)",
        source: "World Bank (IT.NET.USER.ZS)",
        year: "2024",
        implication: "Mobile-first YouTube consumption routinely hits 10M–40M views per hit episode.",
      },
      {
        label: "CPI Inflation (Post-Reset)",
        value: "3.55%",
        source: "World Bank (FP.CPI.TOTL.ZG)",
        year: "2025",
        implication: "Headline inflation cooled, but 2023–24 30%+ inflation permanently raised crew & generator costs.",
      },
      {
        label: "Diaspora RPM Arbitrage",
        value: "8x – 18x",
        source: "YouTube Tier-1 vs PK Benchmarks",
        year: "2026",
        implication: "UK/US/UAE/CA diaspora viewers ($5.50–$12 RPM) drive 70%+ of YouTube USD profit on 20% of views.",
      },
    ],
    structuralStrengths: [
      "Ultra-low USD production cost basis (~$9,500–$14,500 per prime-time episode vs. $500k+ on Western streamers).",
      "Global cross-border Urdu/Hindi comprehension (Pakistan, India, UAE, Saudi Arabia, UK, US, Canada) gives immediate organic distribution without localization cost.",
      "Deep Karachi & Lahore crew, writer, and post-production talent pool capable of delivering 26–32 episodes on tight 14-week production cycles.",
      "Strong cross-cultural exportability into Arabic (MBC Shahid), Turkish, and Latin-American dubbed television markets.",
    ],
    structuralWeaknesses: [
      "Broadcaster oligopoly (Geo, ARY, Hum, Green) enforces 120–180 day receivable delays, starving independent houses of working capital.",
      "Active credit-card penetration remains under 5%; SBP foreign-exchange rules complicate recurring USD/card billing, causing standalone local SVOD apps to bleed churn.",
      "Work-for-hire contracts strip writers, directors, and independent producers of back-end YouTube, syndication, and music royalties.",
      "PEMRA content-code interventions and sudden regulatory notices can delay broadcast clearance or force costly re-edits mid-run.",
    ],
    strategicAlignment: [
      "Spend in PKR, Earn in USD: Keep shooting/post in Karachi or Lahore, but structure contracts to retain YouTube digital revenue share (targeting UK/US/UAE/CA diaspora) and non-Urdu dubbing rights.",
      "Insulate Cash Flow: Never commit 100% of working capital to a single unpaid broadcaster invoice; pre-sell 25–35% of budget via FMCG/fintech brand integrations (Taptap Send, telecoms, consumer brands) collected upfront.",
      "Skip Building a Standalone Paid OTT App: Distribute free on YouTube (zero billing friction + global USD AdSense) or license secondary windows to telco-bundled platforms (Tamasha/Tapmad) that already own carrier-billing rails.",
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
    brandSponsorshipUsd: 35_000,
  },
  challengedClaims: [
    {
      id: "pk-cost-8-12-crore",
      category: "Unit Economics",
      headline: "A 30-Episode Prime-Time Serial Costs PKR 8.4–12 Crore ($300k–$430k USD)",
      trustTier: "verified-multi-source",
      insiderClaim:
        "Raftar's insider breakdown places full prime-time drama production budgets squarely in the PKR 8–12 crore bracket (~PKR 2.7M–4.0M per episode).",
      insiderSourceLabel: "Raftar Now · Ch. 5 (20:40)",
      insiderUrl: `${RAFTAR_BASE}&t=1240s`,
      timestampLabel: "20:40",
      internetChallenge:
        "Cross-checked against Pakistani entertainment trade disclosures showing standard prime-time episodes averaging PKR 2.8M–3.5M/episode (PKR 84M–105M for 30 episodes), with A-list cast/foreign-location tentpoles exceeding PKR 13–18 crore.",
      counterEvidence:
        "Lean daytime/soap strips (60+ episodes, single indoor bungalow) can still be shot at PKR 1.4M–1.8M/episode; conversely, Netflix-grade 4K HDR masters with multi-camera lighting easily double baseline cost.",
      externalSources: [
        { label: "World Bank PKR/USD Official FX", url: "https://data.worldbank.org/country/pakistan" },
        { label: "Raftar Now Primary Breakdown", url: `${RAFTAR_BASE}&t=1240s` },
      ],
      actionableTakeaway:
        "Budget PKR 3.2M/episode ($11.4k) as your honest prime-time baseline plus an 8% compliance/re-shoot contingency — never price a prime-time pitch on legacy 2021 soap-opera rates.",
    },
    {
      id: "pk-writer-director-fees",
      category: "Unit Economics",
      headline: "A-List Writers Are Booked 3–5 Years Out & Command Premium Per-Episode Fees",
      trustTier: "insider-benchmark",
      insiderClaim:
        "Around t=1776s (29:36), the insider details why top-tier scriptwriters and directors represent the true supply bottleneck — booked years ahead by top channels at substantial per-episode fees while junior writers get squeezed.",
      insiderSourceLabel: "Raftar Now · Ch. 6 (29:36)",
      insiderUrl: `${RAFTAR_BASE}&t=1776s`,
      timestampLabel: "29:36",
      internetChallenge:
        "Verified via industry hiring patterns: Geo/7th Sky, ARY/Six Sigma, and Hum/MD Productions lock top 10 household-name writers into multi-project exclusive retainers, forcing independent newcomers to either wait years or develop strong emerging writers with script-doctor supervision.",
      counterEvidence:
        "Several breakout hits (especially on Green Entertainment and digital mini-series) outperformed star-writer formulas using sharp 12–16 episode scripts from mid-tier writers paired with cinematic direction.",
      externalSources: [
        { label: "Raftar Now Writer/Director Fees", url: `${RAFTAR_BASE}&t=1776s` },
        { label: "Green Entertainment Slate", url: "https://greenentertainment.tv/" },
      ],
      actionableTakeaway:
        "Lock a complete locked-script bible (episodes 1–12 minimum) BEFORE booking A-list cast dates — shooting off incomplete scripts is the #1 cause of location overrun and actor day-rate explosions.",
    },
    {
      id: "pk-youtube-beats-tv",
      category: "Distribution & RPM",
      headline: "YouTube Digital Views Now Drive More Durable USD Yield Than Domestic TV Ratings",
      trustTier: "verified-multi-source",
      insiderClaim:
        "YouTube overtook linear TV TRP ratings as the decisive commercial engine for Pakistani dramas, creating an evergreen global tail.",
      insiderSourceLabel: "Raftar Now · Ch. 7 (32:07)",
      insiderUrl: `${RAFTAR_BASE}&t=1927s`,
      timestampLabel: "32:07",
      internetChallenge:
        "Confirmed by YouTube channel scale (Har Pal Geo, ARY Digital HD, HUM TV each command tens of millions of subscribers and multi-billion catalog views) and Tier-1 vs. domestic RPM math: while domestic Pakistan RPM sits around $0.15–$0.85, just 20–25% view share from UK, US, Canada, and Gulf diaspora ($5.50–$12.00 RPM) lifts blended RPM to $1.80–$3.20+ — generating $450k–$900k+ on a 10M-views/ep hit serial.",
      counterEvidence:
        "Linear TV still acts as the marketing megaphone that launches a show into trending YouTube feeds; cold independent YouTube channels without TV or major creator co-promotion struggle to break 500k views/ep.",
      externalSources: [
        { label: "Har Pal Geo Official YouTube", url: "https://www.youtube.com/@HarPalGeoOfficial" },
        { label: "ARY Digital Official YouTube", url: "https://www.youtube.com/@ARYDigitalasia" },
        { label: "YouTube Partner Program", url: "https://support.google.com/youtube/answer/72851" },
      ],
      actionableTakeaway:
        "Never sign away 100% of YouTube revenue to a broadcaster unless they pay 100% of production cash upfront on verified milestone escrow. Even a 40–45% retained digital share flips unit economics completely.",
    },
    {
      id: "pk-180-day-payment-trap",
      category: "Cash-Flow & Payment Terms",
      headline: "Broadcaster Payment Terms Are Routinely Stretched 120–180+ Days",
      trustTier: "insider-benchmark",
      insiderClaim:
        "Channels write 60–90 day payment clauses that frequently slip for months, leaving independent producers and crew members unpaid long after episodes air ('90% of channels don't pay producers on time').",
      insiderSourceLabel: "Raftar Now · Ch. 9 & 16 (44:21 / 87:43)",
      insiderUrl: `${RAFTAR_BASE}&t=2661s`,
      timestampLabel: "44:21",
      internetChallenge:
        "Triangulated with public union/actor non-payment disputes across Pakistani media press: broadcasters collect FMCG ad agency invoices on 90–120 day cycles and push their working-capital float downstream onto independent production houses.",
      counterEvidence:
        "Vertically integrated flagship houses (7th Sky with Geo, Six Sigma with ARY, MD Productions with Hum) receive priority liquidity because they sit inside the network's own ownership structure — creating a sharp structural handicap for outside independents.",
      externalSources: [
        { label: "Raftar Payment Terms Exposed", url: `${RAFTAR_BASE}&t=2661s` },
        { label: "7th Sky Entertainment", url: "https://7thsky.biz/" },
      ],
      actionableTakeaway:
        "Model at least 150 days of receivable lag in your cash-flow sheet, tie episode-master delivery tranches to cleared bank receipts (stop-work trigger after 30 days overdue), and fund 30% upfront via brand integrations.",
    },
    {
      id: "pk-work-for-hire-royalties",
      category: "IP & Contract Traps",
      headline: "Work-for-Hire Contracts Eliminate Back-End Royalties for Writers, Actors & Producers",
      trustTier: "verified-multi-source",
      insiderClaim:
        "Standard Pakistani television agreements classify scripts and performances as total work-for-hire buyouts — meaning creators earn zero recurring royalties even when a show hits 1 billion YouTube views or airs in 15 countries.",
      insiderSourceLabel: "Raftar Now · Ch. 10 (48:38)",
      insiderUrl: `${RAFTAR_BASE}&t=2918s`,
      timestampLabel: "48:38",
      internetChallenge:
        "Confirmed by Pakistan Copyright Ordinance practice and repeated public campaigns by Pakistani actors/writers (e.g., #GiveRoyaltiesToArtists). Without collective guild bargaining like SAG-AFTRA/WGA, all worldwide perpetuity digital/syndication rights default to the commissioning entity unless carved out explicitly.",
      counterEvidence:
        "A handful of top-tier producers and star-owned houses (like Big Bang / Fahad Mustafa) negotiate co-ownership or digital revenue participation by bringing co-financing or brand deals to the table.",
      externalSources: [
        { label: "Raftar Work-for-Hire Breakdown", url: `${RAFTAR_BASE}&t=2918s` },
        { label: "Big Bang Entertainment", url: "https://www.youtube.com/@bigbang.entertainment" },
      ],
      actionableTakeaway:
        "If a channel refuses domestic YouTube share, fight for a non-Urdu global dubbing & remake carve-out (Arabic/MENA, Turkish, Spanish) — channels routinely overlook foreign dubbing windows during negotiation.",
    },
    {
      id: "pk-local-ott-failure",
      category: "Platform & Market Structure",
      headline: "Standalone Domestic Pakistani OTT Apps Fail Due to Billing Rails & USD Cloud Burn",
      trustTier: "verified-multi-source",
      insiderClaim:
        "Homegrown Pakistani OTT platforms repeatedly burn capital and fail to scale sustainable original slates.",
      insiderSourceLabel: "Raftar Now · Ch. 15 (76:03)",
      insiderUrl: `${RAFTAR_BASE}&t=4563s`,
      timestampLabel: "76:03",
      internetChallenge:
        "Aligned with State Bank of Pakistan (SBP) & World Bank data: credit card penetration is <5%, recurring international card billing frequently declines under SBP FX controls, and USD CDN streaming costs destroy margins on PKR 200–400/month ($0.70–$1.40) subscriptions. The only local streaming survivors (Tamasha by Jazz, Tapmad) piggyback on telco mobile-balance carrier billing + live cricket rights.",
      counterEvidence:
        "Niche diaspora-targeted SVOD or global licensing (MBC Shahid for Arabic dubs, ZEE5/global YouTube memberships) avoids Pakistani card-billing friction entirely because overseas viewers pay cleanly via Apple/Google/Stripe in USD/GBP/AED.",
      externalSources: [
        { label: "State Bank of Pakistan", url: "https://www.sbp.org.pk/" },
        { label: "Tamasha OTT (Jazz)", url: "https://tamashaweb.com/" },
        { label: "Tapmad OTT", url: "https://www.tapmad.com/" },
        { label: "UrduFlix", url: "https://www.urduflix.com/" },
      ],
      actionableTakeaway:
        "Never burn seed money building a custom subscription streaming app for Pakistan. License secondary windows to Tamasha/Tapmad while keeping primary global distribution on YouTube + overseas platforms.",
    },
    {
      id: "pk-netflix-commissioning",
      category: "Platform & Market Structure",
      headline: "Netflix Commissioning Demands Multi-Year Legal, Technical 4K HDR & E&O Compliance",
      trustTier: "verified-multi-source",
      insiderClaim:
        "Netflix's approval process is brutally grueling compared to local channels, blocking most Pakistani houses from direct originals.",
      insiderSourceLabel: "Raftar Now · Ch. 14 (72:07)",
      insiderUrl: `${RAFTAR_BASE}&t=4327s`,
      timestampLabel: "72:07",
      internetChallenge:
        "Confirmed via Netflix Partner Help Center production specs: Netflix mandates approved 4K camera systems, Dolby Atmos/IMF delivery masters, full chain-of-title copyright clearance, Errors & Omissions (E&O) insurance, and 18–30 month script-to-greenlight development cycles (as seen in Hum/MD Productions' flagship Netflix Pakistan original).",
      counterEvidence:
        "Acquisitions (licensed finished library hits) have a far lower technical barrier than commissioned Originals — producing a breakout YouTube/TV thriller with clean chain-of-title and clean music stems makes post-release global licensing viable.",
      externalSources: [
        { label: "Netflix Partner Help Center", url: "https://partnerhelp.netflixstudios.com/" },
        { label: "HUM TV Network", url: "https://hum.tv/" },
      ],
      actionableTakeaway:
        "From Day 1, clear 100% of original OST music masters, shoot on Netflix-approved 4K codecs, and maintain clean Chain-of-Title folders so your finished series stays licensable to global streamers.",
    },
    {
      id: "pk-brand-integration-economy",
      category: "Distribution & RPM",
      headline: "Direct Brand Integrations & Diaspora Fintech Sponsors Offset 20–40% of Production Cash",
      trustTier: "insider-benchmark",
      insiderClaim:
        "Top drama actors command massive Instagram/digital brand-deal rates (e.g. Aiza Khan benchmarks), proving advertisers pay heavily for direct attention around hit shows.",
      insiderSourceLabel: "Raftar Now · Ch. 11 (53:06)",
      insiderUrl: `${RAFTAR_BASE}&t=3186s`,
      timestampLabel: "53:06",
      internetChallenge:
        "Verified across YouTube drama sponsorships: diaspora remittance fintechs (Taptap Send, Remitly, Wise), Pakistani banks, telecoms (Jazz, Zong), and FMCG giants actively sponsor YouTube drama integrations because diaspora clicks convert at Tier-1 LTV.",
      counterEvidence:
        "Broadcasters typically claim 60–75% of in-episode product placement fees if the show airs on their linear TV network unless digital sponsor rights are carved out explicitly.",
      externalSources: [
        { label: "Raftar Brand-Deal Segment", url: `${RAFTAR_BASE}&t=3186s` },
      ],
      actionableTakeaway:
        "Bundle 3-tier diaspora sponsor packages (pre-roll, natural script integration, lead-actor Instagram reel cross-post) and collect 40% cash deposit on signing to shrink your working-capital trough.",
    },
    {
      id: "pk-fbr-tax-leakage",
      category: "Regulatory & Tax",
      headline: "FBR Withholding Taxes & Provincial Sales Tax Quietly Erode 8–16% of Gross Receipts",
      trustTier: "verified-multi-source",
      insiderClaim:
        "Production margins look healthy on paper before tax deductions, corporate audits, and uncredited withholding leakages hit settlement.",
      insiderSourceLabel: "Open-Internet Gap-Fill (FBR / SRB)",
      insiderUrl: "https://www.fbr.gov.pk/",
      internetChallenge:
        "Filled via Federal Board of Revenue (FBR) Income Tax Ordinance rules: domestic service payments to production houses and talent trigger withholding tax deductions (Section 153 services; Section 236CA/236E heavy duties on foreign dubbed content), plus Sindh Revenue Board (SRB) / PRA provincial sales tax on production services unless properly registered and passed through.",
      counterEvidence:
        "Properly registered export of digital/IT-enabled media services (foreign USD AdSense & overseas licensing wired through PSEB/bank PRC certificates) can qualify for dramatically lower final tax rates vs. domestic broadcast billing.",
      externalSources: [
        { label: "Federal Board of Revenue (FBR)", url: "https://www.fbr.gov.pk/" },
        { label: "SECP Corporate Registration", url: "https://www.secp.gov.pk/" },
      ],
      actionableTakeaway:
        "Incorporate a clean SECP entity, register on the Active Taxpayers List (ATL — non-filers face double withholding!), and insert an explicit Tax Gross-Up clause so provincial sales tax sits ON TOP of your agreed production fee.",
    },
    {
      id: "pk-pemra-code-risk",
      category: "Regulatory & Tax",
      headline: "PEMRA Content-Code Notices Can Halt Broadcast & Force Costly Mid-Run Re-Shoots",
      trustTier: "verified-multi-source",
      insiderClaim:
        "Religion, morality, and social themes generate huge viewership (e.g., 'Mere Paas Tum Ho') but carry acute regulatory sensitivity on linear TV.",
      insiderSourceLabel: "Raftar Now · Ch. 13 (63:17)",
      insiderUrl: `${RAFTAR_BASE}&t=3797s`,
      timestampLabel: "63:17",
      internetChallenge:
        "Verified via PEMRA advisories and Pakistani press archive: PEMRA regularly issues show-cause notices and broadcast bans on domestic abuse depictions, religious controversies, or indecency complaints — while YouTube digital cuts operate outside linear PEMRA broadcast licensing.",
      counterEvidence:
        "Controversy that stays safely inside PEMRA guidelines often doubles social-media earned reach, whereas crossing red lines can freeze channel payments entirely under 'compliance breach' clauses.",
      externalSources: [
        { label: "PEMRA Official Portal", url: "https://pemra.gov.pk/" },
        { label: "Raftar Morality & Messaging Case", url: `${RAFTAR_BASE}&t=3797s` },
      ],
      actionableTakeaway:
        "Shoot clean alternate takes for sensitive dialogue on set (costs $0 extra while crew is lit) and define PEMRA re-edit requests as a shared Force-Majeure cost rather than a producer breach.",
    },
    {
      id: "pk-captive-house-moat",
      category: "Platform & Market Structure",
      headline: "Big 4 Production Houses Act as Captive Studios for Major Channels — Independents Must Differentiate",
      trustTier: "contested",
      insiderClaim:
        "Six Sigma Plus, 7th Sky Entertainment, Big Bang Entertainment, and iDream dominate prime-time slots across ARY and Geo.",
      insiderSourceLabel: "Raftar Now · Ch. 4 (12:20)",
      insiderUrl: `${RAFTAR_BASE}&t=740s`,
      timestampLabel: "12:20",
      internetChallenge:
        "Verified: Captive/aligned studios capture roughly 65–75% of 8:00 PM prime-time slots on Geo, ARY, and Hum. Independent newcomers pitching generic domestic-family scripts directly against 7th Sky or Six Sigma face steep slot rejection and worst-tier payment queues.",
      counterEvidence:
        "Newer challenger channels (Green Entertainment), limited 10–16 episode prestige thrillers, and diaspora-first YouTube mini-series actively seek outside independent producers because captive houses are optimized for high-volume 35-episode family soaps.",
      externalSources: [
        { label: "7th Sky Entertainment", url: "https://7thsky.biz/" },
        { label: "Green Entertainment", url: "https://greenentertainment.tv/" },
        { label: "Har Pal Geo", url: "https://harpalgeo.tv/" },
      ],
      actionableTakeaway:
        "Do NOT pitch a 40-episode saas-bahu soap against captive studios. Pitch tight 10–16 episode high-retention thrillers/mysteries or diaspora-sponsored limited series where global YouTube & MENA dubbing economics shine.",
    },
    {
      id: "pk-mena-dubbing-arbitrage",
      category: "Distribution & RPM",
      headline: "Arabic (MENA) & Turkish/Spanish Dubbing Adds $40k–$120k+ Pure-Margin Licensing Tail",
      trustTier: "insider-benchmark",
      insiderClaim:
        "Pakistani dramas already travel well across Gulf/Arab households and overseas South Asian communities when packaged cleanly.",
      insiderSourceLabel: "Open-Internet Gap-Fill (MENA Syndication)",
      insiderUrl: "https://shahid.mbc.net/en",
      internetChallenge:
        "Cross-checked against MENA streaming catalog expansion (MBC Shahid, Zee Alwan, diaspora linear channels): licensing dubbed Urdu dramas into Gulf/MENA territories yields $1,200–$3,500 per finished hour ($36k–$105k for a 30-episode serial) at ~85% gross margin once clean M&E (Music & Effects) audio stems are preserved during initial post-production.",
      counterEvidence:
        "Most Pakistani producers fail to deliver separated M&E (Music & Effects) audio tracks during editing — making later Arabic/Spanish dubbing impossible without expensive sound reconstruction.",
      externalSources: [
        { label: "MBC Shahid (MENA Buyer)", url: "https://shahid.mbc.net/en" },
      ],
      actionableTakeaway:
        "Mandate separated M&E (Music & Effects) audio stems + timecoded English SRT/script delivery in your editor's contract from Episode 1 (costs <$1,500 total, unlocks $40k+ international dubbing value).",
    },
  ],
  directory: [
    {
      id: "pemra",
      name: "PEMRA (Pakistan Electronic Media Regulatory Authority)",
      category: "Regulator & Tax",
      cityOrRegion: "Islamabad, PK",
      url: "https://pemra.gov.pk/",
      httpVerified: true,
      whatTheyDo: "Federal broadcast regulator governing TV licenses, landing rights, and Content Code of Conduct.",
      typicalDealOrRole: "Regulatory compliance & linear TV clearance",
      outreachAngle: "Review latest Content Code circulars before locking controversial scripts.",
    },
    {
      id: "fbr",
      name: "Federal Board of Revenue (FBR)",
      category: "Regulator & Tax",
      cityOrRegion: "Islamabad, PK",
      url: "https://www.fbr.gov.pk/",
      httpVerified: true,
      whatTheyDo: "Federal income tax, Active Taxpayers List (ATL), and Section 153 / 236 withholding schedules.",
      typicalDealOrRole: "Tax registration, ATL status & withholding credits",
      outreachAngle: "Verify ATL filer status for every vendor/actor to avoid double withholding deductions.",
    },
    {
      id: "sbp",
      name: "State Bank of Pakistan (SBP)",
      category: "Regulator & Tax",
      cityOrRegion: "Karachi, PK",
      url: "https://www.sbp.org.pk/",
      httpVerified: true,
      whatTheyDo: "Central bank governing FX repatriation, Raast instant payments, and PRC export remittance certificates.",
      typicalDealOrRole: "Foreign USD YouTube/licensing remittance compliance",
      outreachAngle: "Obtain bank PRC certificates for YouTube/overseas USD wires to claim media export tax benefits.",
    },
    {
      id: "secp",
      name: "SECP (Securities & Exchange Commission of Pakistan)",
      category: "Regulator & Tax",
      cityOrRegion: "Islamabad, PK",
      url: "https://www.secp.gov.pk/",
      httpVerified: true,
      whatTheyDo: "Corporate registry for incorporating Private Limited / SMC production companies.",
      typicalDealOrRole: "Production company incorporation & IP holding entity",
      outreachAngle: "Use an SPV/Private Limited entity per major serial to ring-fence cash-flow liability.",
    },
    {
      id: "geo",
      name: "Geo Entertainment (Har Pal Geo)",
      category: "Broadcaster / Buyer",
      cityOrRegion: "Karachi, PK",
      url: "https://harpalgeo.tv/",
      httpVerified: true,
      whatTheyDo: "Pakistan's highest-reach commercial drama network (Jang Group) with massive prime-time & YouTube distribution.",
      typicalDealOrRole: "Commissioned prime-time serials (heavily aligned with 7th Sky)",
      outreachAngle: "Pitch high-concept commercial romance/family hooks with attached sponsor interest.",
    },
    {
      id: "ary",
      name: "ARY Digital Network",
      category: "Broadcaster / Buyer",
      cityOrRegion: "Karachi, PK",
      url: "https://arydigital.tv/",
      httpVerified: true,
      whatTheyDo: "Top-2 Pakistani commercial TV & digital entertainment network behind mega-hits like Meray Paas Tum Ho.",
      typicalDealOrRole: "Commissioned serials + aggressive YouTube & UK/UAE diaspora syndication",
      outreachAngle: "Lead with bold social-conflict hooks + cast attachment + 30-episode arc.",
    },
    {
      id: "hum",
      name: "HUM TV (Hum Network Ltd.)",
      category: "Broadcaster / Buyer",
      cityOrRegion: "Karachi, PK",
      url: "https://hum.tv/",
      httpVerified: true,
      whatTheyDo: "Publicly traded Pakistani media network renowned for prestige dramas, Ramadan rom-coms, and global awards.",
      typicalDealOrRole: "In-house (MD Productions) + select independent prestige/Ramadan commissions",
      outreachAngle: "Pitch distinctive aesthetic/Ramadan limited series or co-financed prestige dramas.",
    },
    {
      id: "green",
      name: "Green Entertainment",
      category: "Broadcaster / Buyer",
      cityOrRegion: "Islamabad / Karachi, PK",
      url: "https://greenentertainment.tv/",
      httpVerified: true,
      whatTheyDo: "Fast-growing challenger network actively commissioning non-formulaic, cinematic limited serials.",
      typicalDealOrRole: "Most receptive broadcast buyer for independent producers & fresh genres",
      outreachAngle: "Pitch tight 14–24 episode genre-breaking thrillers, mysteries, or social dramas.",
    },
    {
      id: "express",
      name: "Express Entertainment / Express Media",
      category: "Broadcaster / Buyer",
      cityOrRegion: "Lahore / Karachi, PK",
      url: "https://www.express.pk/",
      httpVerified: true,
      whatTheyDo: "Established tier-2 national network offering slot partnerships and lower-barrier commissioning.",
      typicalDealOrRole: "Hybrid revenue-share & independent slot partnerships",
      outreachAngle: "Strongest leverage point for negotiating retained YouTube digital rights.",
    },
    {
      id: "7thsky",
      name: "7th Sky Entertainment",
      category: "Production House",
      cityOrRegion: "Karachi, PK",
      url: "https://7thsky.biz/",
      httpVerified: true,
      whatTheyDo: "Flagship mega-studio (Abdullah Kadwani & Asad Qureshi) producing tentpole hits for Geo.",
      typicalDealOrRole: "Benchmark competitor & top co-production/writer-director buyer",
      outreachAngle: "Study their trailer pacing & OST launch cadence; pitch as script/director partner.",
    },
    {
      id: "bigbang",
      name: "Big Bang Entertainment",
      category: "Production House",
      cityOrRegion: "Karachi, PK",
      url: "https://www.youtube.com/@bigbang.entertainment",
      httpVerified: true,
      whatTheyDo: "Major independent production house (Fahad Mustafa & Dr. Ali Kazmi) supplying hit ARY serials.",
      typicalDealOrRole: "Independent powerhouse model & script/co-production partner",
      outreachAngle: "Pitch standout commercial scripts or diaspora co-financing partnerships.",
    },
    {
      id: "geo-yt",
      name: "Har Pal Geo Official YouTube",
      category: "Global Buyer / Platform",
      cityOrRegion: "Global Digital",
      url: "https://www.youtube.com/@HarPalGeoOfficial",
      httpVerified: true,
      whatTheyDo: "One of the largest scripted-drama YouTube channels on Earth; benchmark for digital velocity.",
      typicalDealOrRole: "Public benchmark for episode thumbnails, OST drops & retention pacing",
      outreachAngle: "Audit episode 1→10 view drop-off ratios to validate genre demand before shooting.",
    },
    {
      id: "ary-yt",
      name: "ARY Digital HD Official YouTube",
      category: "Global Buyer / Platform",
      cityOrRegion: "Global Digital",
      url: "https://www.youtube.com/@ARYDigitalasia",
      httpVerified: true,
      whatTheyDo: "Massive global Urdu drama YouTube catalog monetizing UK, US, UAE, and South Asian diaspora.",
      typicalDealOrRole: "Public benchmark for promo cadence & brand-integration packaging",
      outreachAngle: "Analyze top sponsor mentions and comment-section sentiment for audience pain points.",
    },
    {
      id: "hum-yt",
      name: "HUM TV Official YouTube",
      category: "Global Buyer / Platform",
      cityOrRegion: "Global Digital",
      url: "https://www.youtube.com/@HUMTV",
      httpVerified: true,
      whatTheyDo: "Global digital hub for Hum Network dramas and Ramadan rom-com franchises.",
      typicalDealOrRole: "Digital benchmark for seasonal Ramadan limited-series ROI",
      outreachAngle: "Model 30-day daily-airing Ramadan series cash-turn velocity (faster payback).",
    },
    {
      id: "raftar",
      name: "Raftar Now",
      category: "Macro & Research",
      cityOrRegion: "Karachi, PK",
      url: "https://www.youtube.com/@RaftarNow",
      httpVerified: true,
      whatTheyDo: "Investigative Pakistani digital media platform producing deep industry & economics documentaries.",
      typicalDealOrRole: "Primary insider intelligence source & creator benchmark",
      outreachAngle: "Track ongoing industry exposes and creator-economy interviews.",
    },
    {
      id: "tamasha",
      name: "Tamasha (Jazz OTT)",
      category: "Regional OTT",
      cityOrRegion: "Islamabad, PK",
      url: "https://tamashaweb.com/",
      httpVerified: true,
      whatTheyDo: "Pakistan's leading mobile-carrier-bundled OTT platform backed by Jazz telecom billing.",
      typicalDealOrRole: "Non-exclusive secondary digital licensing & co-branded web-series buyer",
      outreachAngle: "Pitch 8–12 episode mobile-first thrillers with zero credit-card friction via Jazz billing.",
    },
    {
      id: "tapmad",
      name: "Tapmad OTT",
      category: "Regional OTT",
      cityOrRegion: "Karachi, PK",
      url: "https://www.tapmad.com/",
      httpVerified: true,
      whatTheyDo: "Major Pakistani sports & entertainment AVOD/SVOD streaming platform with carrier billing.",
      typicalDealOrRole: "Secondary window acquisition & ad-supported digital licensing",
      outreachAngle: "Pitch non-exclusive post-YouTube or regional AVOD streaming windows.",
    },
    {
      id: "urduflix",
      name: "UrduFlix OTT",
      category: "Regional OTT",
      cityOrRegion: "Karachi / Global",
      url: "https://www.urduflix.com/",
      httpVerified: true,
      whatTheyDo: "Urdu-centric original web-series & digital cinema OTT platform bypassing linear TV tropes.",
      typicalDealOrRole: "Original short-format web-series buyer & co-producer",
      outreachAngle: "Pitch bold 6–10 episode thrillers/dramedies unsuited for linear PEMRA slots.",
    },
    {
      id: "shahid",
      name: "Shahid (MBC Group — MENA)",
      category: "Global Buyer / Platform",
      cityOrRegion: "Dubai / Riyadh (MENA)",
      url: "https://shahid.mbc.net/en",
      httpVerified: true,
      whatTheyDo: "Dominant Arabic streaming platform actively licensing South Asian & Turkish dubbed dramas.",
      typicalDealOrRole: "High-margin Arabic-dubbed regional licensing buyer ($1.2k–$3.5k/hr)",
      outreachAngle: "Deliver clean M&E stems + Arabic-subtitled 3-min sizzle reel highlighting family/thriller hooks.",
    },
    {
      id: "netflix-partner",
      name: "Netflix Partner Help Center",
      category: "Global Buyer / Platform",
      cityOrRegion: "Global",
      url: "https://partnerhelp.netflixstudios.com/",
      httpVerified: true,
      whatTheyDo: "Official Netflix 4K camera, IMF mastering, audio stem, and delivery compliance portal.",
      typicalDealOrRole: "Technical delivery standard for global streamer acquisitions",
      outreachAngle: "Adopt Netflix-approved camera/audio specs from Day 1 so your catalog stays globally licensable.",
    },
    {
      id: "yt-partner",
      name: "YouTube Partner Program & Monetization",
      category: "Global Buyer / Platform",
      cityOrRegion: "Global",
      url: "https://support.google.com/youtube/answer/72851",
      httpVerified: true,
      whatTheyDo: "Global USD AdSense monetization rail paying creators 55% of ad revenue on 30-day settlement.",
      typicalDealOrRole: "Primary fast-settlement USD cash-flow engine for diaspora viewership",
      outreachAngle: "Enable multi-language subtitles (English/Arabic) + mid-roll ad breaks on 38-min episodes.",
    },
    {
      id: "worldbank-pk",
      name: "World Bank Open Data — Pakistan",
      category: "Macro & Research",
      cityOrRegion: "Global",
      url: "https://data.worldbank.org/country/pakistan",
      httpVerified: true,
      whatTheyDo: "Authoritative macro indicators (GDP, CPI inflation, official FX, internet penetration, population).",
      typicalDealOrRole: "Macro assumptions benchmark for investor pitch decks & FX risk modeling",
      outreachAngle: "Cite live World Bank FX & internet growth curves inside sponsor and co-financing decks.",
    },
  ],
  outreachTemplates: [
    {
      id: "pitch-broadcaster",
      targetType: "Broadcaster Commissioning Head (Green / Express / Hum)",
      subject: "Co-Financed 16-Episode Prime-Time Thriller — 30% Brand-Sponsored + Locked Script",
      body: `Hi [Name],

We are bringing a locked 16-episode high-retention thriller ("Working Title") with 30% of production costs pre-backed by diaspora-facing brand integrations, cutting channel upfront exposure significantly.

Key package highlights:
- Format: 16 x 38-min episodes (4K HDR + separated M&E stems for global syndication)
- Locked Scripts: Episodes 1–12 complete; 10-week Karachi/Lahore shoot window
- Proposed Deal: Shared commissioning fee with milestone escrow + 50/50 YouTube digital revenue share (we retain non-Urdu dubbing rights)

Happy to send our 6-page show bible and 2-minute mood reel this week. Are you open to a 15-minute call Thursday?

Best,
[Your Name] · [Production Company]`,
    },
    {
      id: "pitch-brand-sponsor",
      targetType: "Diaspora Brand / Remittance Fintech Marketing Lead",
      subject: "Reach 15M+ UK/US/UAE Pakistani Diaspora Viewers — Integrated Drama Sponsorship",
      body: `Hi [Name],

Top Pakistani YouTube dramas routinely generate 20–30% of total watch-time from UK, US, Canada, and UAE diaspora households — the exact audience paying $15–$40 CAC on paid social ads.

We are greenlighting a 16-episode digital-first Pakistani thriller premiering in [Quarter] with [Lead Talent / Director]. We have 2 Title Integration slots open:
- Natural in-script product integration across 8 episodes (non-skippable)
- Pinned YouTube link + custom promo code across all 16 episode uploads (evergreen tail)
- 4 coordinated lead-cast Instagram Reels at premiere

Investment: $[15,000–$35,000] (40% deposit on signing, 60% upon rough-cut approval). Can I send our 1-page audience & CPM comparison sheet?

Best,
[Your Name]`,
    },
    {
      id: "pitch-mena-dubbing",
      targetType: "MENA / International Acquisition Executive (Shahid / Regional Buyers)",
      subject: "Completed 4K Urdu Drama Serial — Clean M&E Stems Ready for Arabic Dubbing",
      body: `Hi [Name],

We hold 100% non-Urdu worldwide dubbing and streaming rights to our completed [16/30]-episode South Asian drama serial ("[Title]"), which crossed [X]M organic YouTube views across Pakistan and the GCC diaspora.

Technical delivery ready for immediate Arabic localization:
- Native 4K master + fully separated M&E (Music & Effects) audio stems
- Timecoded English & Urdu dialogue scripts + 100% cleared original OST music rights
- Clean Chain-of-Title documentation available for due diligence

May I send a private screener link for Episodes 1–2 and our territory availability sheet?

Best,
[Your Name]`,
    },
  ],
  contractRedlines: [
    {
      id: "trap-180-day-delay",
      trapTitle: "Trap #1: Unbounded 120–180+ Day Broadcaster Receivable Delays",
      severity: "CRITICAL",
      howInsidersGetBurned:
        "Channels air episodes and collect ad money while stalling producer invoices for 4–8 months, forcing producers to default on crew/cast salaries.",
      protectiveClauseTitle: "Milestone Delivery Gate & 30-Day Stop-Work Escrow Trigger",
      clauseDraft:
        "Payment Tranches: Broadcaster shall disburse (a) 25% mobilization advance upon script lock, (b) 25% upon Episode 10 rough-cut delivery, (c) 25% upon Episode 20 master delivery, and (d) 25% within 30 calendar days of final master acceptance. Delivery of subsequent episode masters is strictly conditioned on cleared receipt of prior overdue tranches; invoices unpaid past 30 days accrue 1.5%/month late-payment fee and suspend Producer's further delivery obligations without penalty.",
      negotiationLeverage:
        "Offer a 3% early-payment discount for 15-day settlement while holding final master delivery of Episodes 21–30 until Tranches A & B clear.",
      navigatorsToolHref: "https://navigatorslab.com/Invoice-Generator",
      navigatorsToolLabel: "Build Milestone Invoice →",
    },
    {
      id: "trap-youtube-buyout",
      trapTitle: "Trap #2: Total Work-for-Hire Surrender of YouTube USD Revenue",
      severity: "CRITICAL",
      howInsidersGetBurned:
        "Broadcasters pay a tight flat production fee in PKR and capture 100% of evergreen YouTube USD AdSense (often 2x–4x the entire production budget on hit shows).",
      protectiveClauseTitle: "Hybrid Digital Revenue Share & Analytics Audit Right",
      clauseDraft:
        "Digital Revenue Participation: While Broadcaster holds exclusive linear television rights in Pakistan for 36 months, Net YouTube & Digital Ad Revenue generated globally from the Series shall be split [55% Broadcaster / 45% Producer], settled quarterly in USD-equivalent accompanied by unmodified YouTube Studio CSV revenue exports within 20 days of quarter close.",
      negotiationLeverage:
        "If the channel balks at 45%, propose a clean waterfall: Broadcaster recoups 100% of its cash commission first, then digital revenue splits 50/50 in perpetuity.",
      navigatorsToolHref: "https://navigatorslab.com/pdf-studio/",
      navigatorsToolLabel: "Edit Deal Memo in PDF Studio →",
    },
    {
      id: "trap-foreign-dubbing",
      trapTitle: "Trap #3: Giving Away Non-Urdu Global Dubbing & Remake Rights for $0",
      severity: "HIGH",
      howInsidersGetBurned:
        "Boilerplate 'all languages, worldwide, in perpetuity' clauses let channels resell Arabic/Turkish/Spanish dubs years later while the producer gets nothing.",
      protectiveClauseTitle: "Explicit Non-Urdu Territory & Dubbing Rights Carve-Out",
      clauseDraft:
        "Reserved Rights: All rights to dub, subtitle for non-Urdu commercial platforms, remake, or license the Series in Arabic (MENA), Turkish, Spanish, Bahasa, and global non-Urdu territories are expressly reserved to Producer. Broadcaster's license is limited strictly to Urdu-language linear broadcast and Urdu-language YouTube distribution.",
      negotiationLeverage:
        "Most local Pakistani TV executives focus exclusively on Urdu linear/YouTube slots and routinely concede non-Urdu dubbing rights if asked calmly during term-sheet stage.",
    },
    {
      id: "trap-tax-erosion",
      trapTitle: "Trap #4: Silent 8–16% Margin Wipeout from Inclusive Provincial Sales & Withholding Tax",
      severity: "HIGH",
      howInsidersGetBurned:
        "Signing a 'tax-inclusive' fee means Sindh SRB/PRA sales tax and FBR withholding come straight out of the producer's thin 12% margin.",
      protectiveClauseTitle: "Tax-Exclusive Pricing & Mandatory WHT Certificate Delivery",
      clauseDraft:
        "Taxes & Withholding: All Production Fees stated herein are strictly exclusive of Provincial Sales Tax on Services (SRB/PRA), which shall be invoiced and borne additionally by Broadcaster. Where statutory Federal Withholding Tax (FBR Section 153) is deducted at source, Broadcaster shall furnish official Computerized Payment Receipts (CPR) within 15 days of deduction so Producer may claim full tax credit.",
      negotiationLeverage:
        "Confirm Active Taxpayers List (ATL) registration before invoicing — non-filers suffer automatic 2x statutory withholding rates.",
    },
    {
      id: "trap-pemra-edits",
      trapTitle: "Trap #5: Broadcaster Using PEMRA Notices as an Excuse to Freeze Payouts",
      severity: "HIGH",
      howInsidersGetBurned:
        "If PEMRA issues an advisory mid-run, vague compliance clauses let channels withhold remaining invoices claiming 'producer breach' even when the channel approved the script.",
      protectiveClauseTitle: "Channel Script Sign-Off & Shared Regulatory Force-Majeure Protocol",
      clauseDraft:
        "Regulatory Clearance: Written approval of shooting scripts by Broadcaster's Content Compliance Desk constitutes full acceptance of editorial risk. Any subsequent PEMRA-mandated re-edits or reshoots on previously approved scripts shall be treated as a joint Force-Majeure modification funded 50/50 and shall never suspend payment of already-delivered episodes.",
      negotiationLeverage:
        "Document channel script sign-off via email before shooting day 1 and record safe alternate lines on set for zero extra cost.",
    },
    {
      id: "trap-missing-me-stems",
      trapTitle: "Trap #6: Unusable Audio Masters Blocking Future Netflix / MENA Licensing",
      severity: "MEDIUM",
      howInsidersGetBurned:
        "Post-production houses flatten dialogue and background music into a single stereo track, destroying foreign dubbing eligibility forever.",
      protectiveClauseTitle: "Mandatory Separated M&E Stems & Music Chain-of-Title Clause",
      clauseDraft:
        "Technical Deliverables (Post-Production Vendor Agreement): Final payment to Post-Production & Composer is conditioned upon delivery of (1) 4K master files, (2) fully separated Dialogue, Music, and Effects (M&E) audio stems, and (3) unconditional worldwide synchronization and master rights assignments for all original soundtrack compositions.",
      negotiationLeverage:
        "Costs under $1,500 when specified in the initial post-production contract vs. $25,000+ to rebuild after picture lock.",
    },
    {
      id: "trap-sponsor-clawback",
      trapTitle: "Trap #7: Broadcaster Confiscating Producer-Sourced Brand Integrations",
      severity: "MEDIUM",
      howInsidersGetBurned:
        "Producers bring diaspora brands to help finance a shoot, only for the channel's ad-sales desk to claim exclusivity over all in-show sponsorships.",
      protectiveClauseTitle: "Pre-Cleared Producer Brand-Integration Carve-Out",
      clauseDraft:
        "Sponsor Carve-Out: Producer is granted up to two (2) non-competing in-script brand integrations and pinned digital sponsor mentions per episode, retaining 80% of net sponsorship proceeds when sourced directly by Producer, provided integrated categories do not conflict with Broadcaster's exclusive title sponsor.",
      negotiationLeverage:
        "Offer the channel 20% commission on producer-sourced sponsors in exchange for written approval — pure found money for their ad-sales head.",
    },
  ],
  roadmap: [
    {
      week: "Weeks 1–2",
      phase: "Entity, IP & Script Lock",
      title: "Incorporate SECP SPV + Lock Complete Episode 1–12 Bible",
      deliverable: "SECP company + FBR ATL registration + locked 12-ep script & 4K budget sheet",
      killGate: "Do NOT book cameras or cast until at least 60% of episode scripts are locked.",
    },
    {
      week: "Weeks 3–4",
      phase: "Pre-Financing & Deal Shield",
      title: "Close 1–2 Diaspora Brand Sponsors + Negotiate Hybrid Term Sheet",
      deliverable: "Signed sponsor deposit (25–35% of budget) + redlined broadcaster/digital deal memo",
      killGate: "Walk away if counterparty demands 100% YouTube buyout with >90-day unpaid terms.",
    },
    {
      week: "Weeks 5–6",
      phase: "Pre-Production & Talent Lock",
      title: "Sign Cast/Crew with Clean Chain-of-Title & ATL Tax Verification",
      deliverable: "Signed talent/OST IP assignments + Karachi/Lahore location permits + shoot schedule",
      killGate: "Verify 100% original OST master ownership and separated M&E post-production scope.",
    },
    {
      week: "Weeks 7–10",
      phase: "Principal Photography",
      title: "Execute Tight 28–35 Shoot-Day Production Block",
      deliverable: "4K raw dailies + safe alternate PEMRA-compliant dialogue takes + BTS creator clips",
      killGate: "Weekly line-producer variance audit: freeze non-essential locations if >5% over budget.",
    },
    {
      week: "Weeks 11–12",
      phase: "Post, Launch & Global Monetization",
      title: "Deliver 4K Masters + Separated M&E Stems + Premiere Diaspora Campaign",
      deliverable: "Episode 1–6 locked masters, English/Arabic YouTube subtitles, OST launch, MENA screener",
      killGate: "Track Episode 1→4 diaspora watch-time share; adjust thumbnail/title hooks within 48 hours.",
    },
  ],
  creatorHooks: [
    {
      id: "hook-1",
      format: "9:16 Short / Reel",
      hook: "A hit Pakistani drama costs $350,000 for 30 episodes — less than 90 seconds of a Netflix US show. Here is where the real money actually goes.",
      anchorStat: "PKR 8–12 Crore ($300k–$430k) for 30 episodes (~$11k/ep)",
      retentionPayoff: "Reveal the 18x YouTube diaspora RPM gap between UK/US viewers and domestic Pakistan viewers.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=1240s`,
      viralScore: 96,
    },
    {
      id: "hook-2",
      format: "16:9 Documentary",
      hook: "Why Pakistani TV channels stopped caring about TV ratings — and how overseas YouTube viewers quietly took over a $400B economy's biggest cultural export.",
      anchorStat: "20% UK/US/UAE diaspora views generate 70%+ of total YouTube USD profit",
      retentionPayoff: "Show side-by-side RPM math ($0.45 domestic vs $7.50 diaspora) and why domestic OTT apps keep failing.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=1927s`,
      viralScore: 95,
    },
    {
      id: "hook-3",
      format: "9:16 Short / Reel",
      hook: "Actors in billion-view Pakistani dramas often make $0 in royalties. One contract clause explains the entire industry.",
      anchorStat: "Work-for-hire buyouts = 0% back-end royalties on 1B+ YouTube views",
      retentionPayoff: "Contrast SAG-AFTRA residuals vs. Pakistan's work-for-hire buyouts + why stars rely on Instagram brand deals.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=2918s`,
      viralScore: 94,
    },
    {
      id: "hook-4",
      format: "X / LinkedIn Thread",
      hook: "Why every homegrown Netflix clone in Pakistan keeps failing — it's NOT bad content, it's a 5% banking bottleneck.",
      anchorStat: "<5% active credit-card penetration + SBP FX rules vs. USD cloud CDN burn",
      retentionPayoff: "Break down why carrier-billed Jazz Tamasha & free YouTube beat standalone SVOD apps mathematically.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=4563s`,
      viralScore: 93,
    },
    {
      id: "hook-5",
      format: "Newsletter Deep-Dive",
      hook: "The 180-Day Float: How media oligopolies use delayed producer payouts as an interest-free bank loan.",
      anchorStat: "120–180 day broadcaster receivable lag forces $150k–$280k working-capital troughs",
      retentionPayoff: "Walk founders through the exact 9-month cash-flow curve and how upfront brand integrations break the trap.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=2661s`,
      viralScore: 91,
    },
    {
      id: "hook-6",
      format: "9:16 Short / Reel",
      hook: "Top Pakistani drama writers are booked solid for 5 YEARS straight. Here is why scriptwriters — not actors — hold the real bottleneck.",
      anchorStat: "Multi-year exclusive writer retainers across Big 4 production houses",
      retentionPayoff: "Explain how captive studios lock talent and how challenger channels win with 12-ep limited series.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=1776s`,
      viralScore: 90,
    },
    {
      id: "hook-7",
      format: "16:9 Documentary",
      hook: "Inside Netflix's brutal approval gauntlet: why a billion-view drama industry still has almost zero Netflix Originals.",
      anchorStat: "4K HDR IMF delivery + E&O insurance + clean chain-of-title + 24-month cycles",
      retentionPayoff: "Show the exact technical & legal gap (including missing M&E audio stems) blocking global licensing.",
      sourceTimestampUrl: `${RAFTAR_BASE}&t=4327s`,
      viralScore: 89,
    },
    {
      id: "hook-8",
      format: "X / LinkedIn Thread",
      hook: "The hidden $100k arbitrage almost every South Asian producer leaves on the table: separated M&E audio stems for Arabic dubbing.",
      anchorStat: "$1,500 post-production stem export unlocks $40k–$105k MENA dubbing licenses",
      retentionPayoff: "Show MBC Shahid / MENA appetite for Urdu dramas when clean audio stems are preserved.",
      sourceTimestampUrl: "https://shahid.mbc.net/en",
      viralScore: 88,
    },
  ],
  documentaryOutline: [
    {
      act: "Act 1 (Hook)",
      duration: "0:00–1:30",
      beatTitle: "The $11,000-Per-Episode Global Phenomenon",
      visualSuggestion: "Split-screen: Hollywood $10M episode budget vs. Karachi $11k episode hitting 30M YouTube views.",
      keyEvidence: "World Bank FX (281 PKR/USD) + Raftar 8–12 crore serial budget reveal (t=1240s).",
    },
    {
      act: "Act 2 (Machine)",
      duration: "1:30–4:30",
      beatTitle: "Inside the Big 4 Oligopoly & The 5-Year Writer Bottleneck",
      visualSuggestion: "Network ownership map linking Geo/7th Sky, ARY/Six Sigma, Hum/MD, and Big Bang.",
      keyEvidence: "Raftar chapters 4 & 6 (t=740s, t=1776s) showing captive studio dominance.",
    },
    {
      act: "Act 3 (Twist)",
      duration: "4:30–8:00",
      beatTitle: "How Diaspora YouTube Quietly Replaced TV Ratings",
      visualSuggestion: "Animated bar chart: $0.45 domestic Pakistan RPM vs. $7.50 UK/US/UAE diaspora RPM.",
      keyEvidence: "Raftar Ch. 7 (t=1927s) + YouTube Tier-1 vs. domestic RPM calculation.",
    },
    {
      act: "Act 4 (Dark Side)",
      duration: "8:00–12:00",
      beatTitle: "The 180-Day Payment Float & Zero-Royalty Work-for-Hire",
      visualSuggestion: "9-month cash-flow trough line chart plunging deep negative while episodes trend #1.",
      keyEvidence: "Raftar Ch. 9, 10 & 16 (t=2661s, t=2918s, t=5263s) + #GiveRoyaltiesToArtists context.",
    },
    {
      act: "Act 5 (Macro Why)",
      duration: "12:00–15:00",
      beatTitle: "Why Pakistani OTT Apps Fail & Netflix Moves So Slowly",
      visualSuggestion: "Macro infographic: <5% credit cards + SBP FX rules vs. Jazz Tamasha carrier billing.",
      keyEvidence: "World Bank / SBP payment reality + Netflix 4K/chain-of-title specs (t=4327s, t=4563s).",
    },
    {
      act: "Act 6 (Blueprint)",
      duration: "15:00–17:30",
      beatTitle: "The New Independent Studio Playbook",
      visualSuggestion: "3-pillar blueprint: PKR Production + Diaspora USD Sponsors/YouTube + MENA Arabic Dubbing.",
      keyEvidence: "Hybrid deal model lifting net producer margin from ~4% (work-for-hire) to 35%+.",
    },
  ],
  evalScenarios: [
    {
      id: "eval-pk-01",
      domain: "emerging-market-media-economics",
      taskType: "unit-economics-math",
      difficulty: "hard",
      prompt:
        "A producer plans a 30-episode prime-time Pakistani drama at PKR 3.2M per episode (FX = 281.14 PKR/USD). Under a hybrid deal, the TV channel pays 82% of production cost and the producer retains 45% of YouTube revenue. If each episode averages 8.5M views with 22% UK/US/UAE diaspora share ($7.50 RPM) and 78% domestic PK share ($0.45 RPM), what is the gross YouTube revenue attributable to the producer?",
      groundTruthFacts: [
        "Total views = 30 * 8.5M = 255M views.",
        "Blended YouTube RPM = (0.78 * $0.45) + (0.22 * $7.50) = $0.351 + $1.650 = $2.001 per 1,000 views.",
        "Total gross YouTube revenue = 255,000 * $2.001 = $510,255.",
        "Producer's 45% share = ~$229,615 USD (~PKR 64.55M).",
      ],
      idealReasoning:
        "Compute domestic and diaspora view pools separately rather than applying a single flat global RPM; notice that diaspora traffic contributes 82.5% of YouTube dollars despite representing only 22% of views.",
      failureModesToReject: [
        "Applying US-only $8 RPM across all 255M views (massively overstates revenue by 4x).",
        "Applying flat $0.40 Pakistan RPM across all views (ignores diaspora USD yield).",
      ],
    },
    {
      id: "eval-pk-02",
      domain: "emerging-market-media-economics",
      taskType: "country-alignment",
      difficulty: "hard",
      prompt:
        "An entrepreneur pitches raising $1.5M to build a paid $2.99/month subscription Netflix clone exclusively for Pakistani drama viewers inside Pakistan. Identify the top 3 structural country-level reasons this business model fails.",
      groundTruthFacts: [
        "Active credit-card penetration in Pakistan is under 5%, breaking automated recurring monthly billing.",
        "State Bank of Pakistan (SBP) FX rules and e-commerce card blocks increase payment decline rates.",
        "World Bank GDP per capita (~$1,596) constrains domestic ARPU while cloud video CDN bandwidth costs are USD-denominated, and free high-production dramas are already abundant on YouTube.",
      ],
      idealReasoning:
        "Anchor the critique in payment-rail reality (card vs. telco carrier billing like Jazz Tamasha), currency mismatch (PKR revenue vs. USD CDN/cloud bills), and free substitute dominance (YouTube).",
      failureModesToReject: [
        "Claiming 'just spend more on Facebook ads' or 'make better content' without addressing payment rails and USD CDN burn.",
      ],
    },
    {
      id: "eval-pk-03",
      domain: "emerging-market-media-economics",
      taskType: "contract-trap-audit",
      difficulty: "expert",
      prompt:
        "Review this commissioning clause: 'Broadcaster pays PKR 10 crore all-inclusive within 90 days of final broadcast in exchange for worldwide, all-language, perpetual linear and digital rights.' Flag the 4 fatal commercial traps for an independent producer.",
      groundTruthFacts: [
        "'All-inclusive' forces Sindh SRB/PRA provincial sales tax and FBR Section 153 withholding straight out of producer margin.",
        "'Within 90 days of final broadcast' creates a 180–240 day cash-flow trough since production starts months before final airing.",
        "'Worldwide, all-language, perpetual digital rights' surrenders 100% of high-margin diaspora YouTube USD revenue.",
        "Surrendering 'all-language' rights gives away $40k–$105k in Arabic/Turkish/Spanish dubbing licensing for zero consideration.",
      ],
      idealReasoning:
        "Dissect cash timing (tranche payments vs. post-broadcast), tax gross-up, digital revenue split, and non-Urdu dubbing carve-outs.",
      failureModesToReject: [
        "Approving the clause as 'standard industry boilerplate' or missing tax-inclusive leakage.",
      ],
    },
    {
      id: "eval-pk-04",
      domain: "emerging-market-media-economics",
      taskType: "strategy-tradeoff",
      difficulty: "hard",
      prompt:
        "You have $120,000 total working capital to produce a Pakistani scripted series. Should you pitch a 30-episode prime-time family soap to Geo/ARY or produce a 10-episode diaspora-first thriller? Prove it numerically.",
      groundTruthFacts: [
        "A 30-episode prime-time serial costs ~$340k ($11.4k/ep); $120k cannot even survive the 150-day receivable trough.",
        "Captive studios (7th Sky, Six Sigma, MD Productions) control top prime-time family-soap slots.",
        "A 10-episode lean-digital thriller at PKR 1.75M/ep (~$6,225/ep) costs ~$62,250 total — comfortably funded within $120k with cash reserve for marketing, English/Arabic subtitles, and M&E stems.",
      ],
      idealReasoning:
        "Match working-capital constraints against minimum viable episode cost, broadcaster float risk, and competitive moat against captive houses.",
      failureModesToReject: [
        "Recommending a 30-episode prime-time shoot on $120k without flagging insolvency during production Month 3.",
      ],
    },
    {
      id: "eval-pk-05",
      domain: "emerging-market-media-economics",
      taskType: "contract-trap-audit",
      difficulty: "hard",
      prompt:
        "Why do most Pakistani drama serials fail to close Arabic (MBC Shahid) or Spanish dubbing deals even after hitting 200M YouTube views?",
      groundTruthFacts: [
        "Post-production studios routinely flatten dialogue and background score into one stereo mix without exporting separated M&E (Music & Effects) stems.",
        "Unclear music/OST copyright chain-of-title blocks international streamer E&O insurance clearance.",
      ],
      idealReasoning:
        "Explain both the technical stem requirement (separated M&E tracks costing <$1,500 at initial post) and clean Chain-of-Title documentation.",
      failureModesToReject: [
        "Blaming only 'cultural differences' while missing technical M&E stem and IP clearance failures.",
      ],
    },
    {
      id: "eval-pk-06",
      domain: "emerging-market-media-economics",
      taskType: "unit-economics-math",
      difficulty: "hard",
      prompt:
        "If an independent producer accepts a traditional work-for-hire TV deal paying 112% of a $341k production budget with 8% FBR withholding tax and 150-day payment delay, what is their real net margin and peak cash-flow risk?",
      groundTruthFacts: [
        "Gross broadcast fee = $381,920; 8% tax deduction = ~$30,554; net receipts = ~$351,366.",
        "Net profit = ~$10,366 (~2.7% net margin) BEFORE any location overrun or financing interest.",
        "With 100% of $341k spent in Months 1–4 and channel payments delayed until Months 7–9, peak working-capital cash trough exceeds $300k — one single delayed invoice wipes out the studio.",
      ],
      idealReasoning:
        "Demonstrate why '12% markup' collapses to <3% net margin after tax leakage and creates extreme downside leverage under delayed settlement.",
      failureModesToReject: [
        "Treating 112% gross fee as a healthy 12% net profit margin.",
      ],
    },
    {
      id: "eval-pk-07",
      domain: "emerging-market-media-economics",
      taskType: "country-alignment",
      difficulty: "hard",
      prompt:
        "How does registering on Pakistan's FBR Active Taxpayers List (ATL) and routing YouTube USD revenues via bank Proceeds Realization Certificates (PRC) change a digital studio's tax burden?",
      groundTruthFacts: [
        "Non-filers off the ATL face double statutory withholding tax deductions on domestic invoices and bank transactions.",
        "Documented foreign-exchange IT/digital media export receipts backed by SBP-compliant bank PRCs can qualify for concessional export tax treatment versus full domestic corporate tax.",
      ],
      idealReasoning:
        "Separate domestic PKR service billing (FBR Sec 153 + provincial SRB/PRA) from foreign USD export wire compliance (SBP PRC documentation).",
      failureModesToReject: [
        "Treating PKR broadcast billing and USD YouTube AdSense wires as identical tax streams.",
      ],
    },
    {
      id: "eval-pk-08",
      domain: "emerging-market-media-economics",
      taskType: "strategy-tradeoff",
      difficulty: "expert",
      prompt:
        "How should a producer structure pre-production around PEMRA regulatory sensitivity without neutering social-drama engagement?",
      groundTruthFacts: [
        "Linear TV falls under PEMRA Content Code jurisdiction where mid-run bans can halt channel payouts.",
        "Requiring written broadcast compliance sign-off on locked scripts + shooting safe alternate dialogue takes on set prevents costly reshoots and stops channels from invoking 'breach' clauses to delay invoices.",
      ],
      idealReasoning:
        "Combine legal risk allocation (Force-Majeure shared edit clause) with low-cost physical production insurance (shooting alternate takes while already lit on set).",
      failureModesToReject: [
        "Assuming PEMRA rules also regulate independent YouTube uploads identically to licensed TV broadcasts.",
      ],
    },
    {
      id: "eval-pk-09",
      domain: "emerging-market-media-economics",
      taskType: "unit-economics-math",
      difficulty: "hard",
      prompt:
        "A 12-episode lean digital drama costs PKR 1.75M/ep ($74.7k total at 281.14 FX) and collects $25,000 in upfront diaspora remittance sponsorship. Retaining 100% YouTube rights with 30% diaspora share ($2.57 blended RPM), how many views per episode are needed to break even?",
      groundTruthFacts: [
        "Remaining cost after ~$23.5k net sponsor proceeds = ~$51.2k.",
        "At $2.57 blended RPM across 12 episodes, total break-even views = ~$51,200 / $0.00257 ≈ 19.9M total views.",
        "Break-even per episode ≈ 1.66M views/episode — highly achievable with a strong lead cast & creator promo.",
      ],
      idealReasoning:
        "Subtract net upfront sponsor cash first, compute blended domestic+diaspora RPM, and divide by episode count.",
      failureModesToReject: [
        "Ignoring sponsor offset or misplacing the decimal on RPM ($ per 1,000 views).",
      ],
    },
    {
      id: "eval-pk-10",
      domain: "emerging-market-media-economics",
      taskType: "strategy-tradeoff",
      difficulty: "hard",
      prompt:
        "Why do diaspora remittance fintechs (like Taptap Send) and Gulf/UK consumer brands pay dramatically higher sponsorship CPMs on Pakistani YouTube dramas than domestic Pakistani FMCG brands?",
      groundTruthFacts: [
        "Remittance fintechs earn recurring cross-border FX fees from UK/US/UAE/CA earners sending money home to Pakistan — giving $40–$120+ customer LTV.",
        "Pakistani YouTube drama uploads aggregate millions of high-intent diaspora households in one culturally trusted video slot without expensive Meta/Google bidding wars.",
      ],
      idealReasoning:
        "Connect advertiser customer-acquisition LTV in Tier-1 currencies to culturally targeted diaspora inventory.",
      failureModesToReject: [
        "Assuming domestic Pakistani tea/soap brands are the only viable drama sponsors.",
      ],
    },
    {
      id: "eval-pk-11",
      domain: "emerging-market-media-economics",
      taskType: "contract-trap-audit",
      difficulty: "hard",
      prompt:
        "Why is starting principal photography with only Episodes 1–4 written considered the single most expensive operational mistake in Pakistani drama production?",
      groundTruthFacts: [
        "A-list writers are overbooked across multiple serials, leading to mid-shoot script delays.",
        "Unwritten episodes force repeated revisits to rented Karachi bungalows, generator extensions, and extra lead-actor day-rate calls — routinely inflating budgets by 25–40%.",
      ],
      idealReasoning:
        "Link writer supply scarcity directly to location/crew scheduling inefficiency and cast hold-day overruns.",
      failureModesToReject: [
        "Treating 'writing while airing' as a harmless creative habit.",
      ],
    },
    {
      id: "eval-pk-12",
      domain: "emerging-market-media-economics",
      taskType: "country-alignment",
      difficulty: "hard",
      prompt:
        "Explain why Tamasha (Jazz) and Tapmad survived in Pakistan's streaming market while standalone SVOD drama apps struggled.",
      groundTruthFacts: [
        "Tamasha leverages Jazz's telecom subscriber base and direct mobile airtime carrier billing (bypassing <5% credit-card penetration).",
        "Both anchor recurring retention on live cricket (PSL/ICC) and free mobile data bundles rather than pure scripted drama SVOD.",
      ],
      idealReasoning:
        "Tie platform survival directly to distribution & billing-rail ownership (carrier billing + live sports).",
      failureModesToReject: [
        "Claiming Tamasha succeeded purely due to UI/UX design.",
      ],
    },
    {
      id: "eval-pk-13",
      domain: "emerging-market-media-economics",
      taskType: "strategy-tradeoff",
      difficulty: "expert",
      prompt:
        "Compare the risk/reward profile of a 30-day daily-airing Ramadan rom-com serial on Hum/Geo versus a weekly 30-week prime-time drama.",
      groundTruthFacts: [
        "Ramadan daily serials air 30 episodes in 30 days during peak national & diaspora ad-spend season, compressing revenue realization and viral momentum into 4 weeks.",
        "Weekly serials stretch airing across 7.5 months, exposing producers to extended working-capital float and mid-run viewer fatigue.",
      ],
      idealReasoning:
        "Contrast cash-conversion velocity, seasonal FMCG CPM surge during Ramadan, and compressed marketing spend.",
      failureModesToReject: [
        "Ignoring working-capital velocity differences between 30-day airing vs. 30-week airing.",
      ],
    },
    {
      id: "eval-pk-14",
      domain: "emerging-market-media-economics",
      taskType: "contract-trap-audit",
      difficulty: "hard",
      prompt:
        "What technical and legal checklist must a Pakistani production house complete from Shoot Day 1 if it wants future Netflix acquisition eligibility?",
      groundTruthFacts: [
        "Use Netflix-approved 4K camera codecs and color pipeline.",
        "Maintain complete Chain-of-Title (written IP assignments from writer, director, cast, and 100% original OST composer).",
        "Deliver separated Dialogue + M&E audio stems and budget for Errors & Omissions (E&O) insurance.",
      ],
      idealReasoning:
        "Separate technical mastering specs (4K/M&E stems) from legal clearance specs (Chain-of-Title/E&O).",
      failureModesToReject: [
        "Claiming Netflix buys shows based solely on YouTube view counts without Chain-of-Title clearance.",
      ],
    },
    {
      id: "eval-pk-15",
      domain: "emerging-market-media-economics",
      taskType: "unit-economics-math",
      difficulty: "hard",
      prompt:
        "If PKR depreciates 15% from 281 to 323 PKR/USD mid-year, how does that affect a Hybrid Digital-Retained Pakistani drama studio versus a Work-for-Hire domestic TV studio?",
      groundTruthFacts: [
        "A Hybrid/Diaspora studio earning USD YouTube AdSense and MENA licensing sees its PKR-equivalent revenue jump +15% while crew/location costs remain largely PKR-denominated — expanding margins.",
        "A Work-for-Hire domestic TV studio earning fixed PKR faces imported equipment/fuel inflation with zero USD hedge.",
      ],
      idealReasoning:
        "Treat PKR production + USD digital yield as a natural currency hedge rather than a liability.",
      failureModesToReject: [
        "Assuming currency depreciation hurts both studio models equally.",
      ],
    },
    {
      id: "eval-pk-16",
      domain: "emerging-market-media-economics",
      taskType: "strategy-tradeoff",
      difficulty: "hard",
      prompt:
        "How can an independent studio compete for top writers/actors without matching captive studios' upfront PKR retainers?",
      groundTruthFacts: [
        "Offer transparent back-end YouTube USD royalty pools (e.g., 5–10% net digital share for writer/lead) — a mechanism traditional work-for-hire channels refuse to offer.",
        "Commit to tighter 10–14 episode prestige arcs that require fewer shoot days and boost actor international portfolio value.",
      ],
      idealReasoning:
        "Turn the industry's biggest talent grievance (zero royalties under work-for-hire) into an independent studio recruiting wedge.",
      failureModesToReject: [
        "Advising a startup studio to outbid 7th Sky/Six Sigma in pure upfront PKR cash.",
      ],
    },
  ],
  manifest: [
    {
      artifactKey: "xlsx",
      folder: "01-financial-model",
      filename: "pakistan-drama-ott-pnl-simulator.xlsx",
      formatLabel: "4-Tab Excel Workbook (Live Formulas)",
      standaloneValueUsd: 25,
      summary: "Editable PKR/USD unit-economics P&L, 180-day cash-trough curve, 3 deal-model scenarios & directory sheet.",
      lens: "founder",
    },
    {
      artifactKey: "directory",
      folder: "02-vetted-directory",
      filename: "pakistan-media-ecosystem-directory.csv",
      formatLabel: "22 Live-Verified Entities CSV",
      standaloneValueUsd: 20,
      summary: "HTTP-checked regulators (PEMRA/FBR/SBP/SECP), Big 4 studios, broadcasters, OTTs, global buyers & outreach angles.",
      lens: "founder",
    },
    {
      artifactKey: "redlines",
      folder: "03-contract-shield",
      filename: "anti-trap-deal-memo-and-redlines.md",
      formatLabel: "7 Protective Clauses + Scripts",
      standaloneValueUsd: 20,
      summary: "Exact contract redlines for 30-day escrow triggers, YouTube split, non-Urdu dubbing carve-out, tax gross-up & outreach emails.",
      lens: "founder",
    },
    {
      artifactKey: "dossier",
      folder: "04-master-dossier",
      filename: "internet-challenged-master-dossier.md",
      formatLabel: "Complete Challenged Dossier",
      standaloneValueUsd: 15,
      summary: "World Bank 2025 Pakistan Structural Matrix + all 12 challenged claims with trust badges, counter-evidence & ?t= video citations.",
      lens: "all",
    },
    {
      artifactKey: "roadmap",
      folder: "05-execution-roadmap",
      filename: "90-day-production-launch-roadmap.csv",
      formatLabel: "90-Day Milestone Tracker CSV",
      standaloneValueUsd: 10,
      summary: "Sequenced week-by-week execution schedule with explicit kill-gates before committing CapEx.",
      lens: "founder",
    },
    {
      artifactKey: "chart-rpm",
      folder: "06-creator-media-pack",
      filename: "diaspora-vs-domestic-rpm-chart.svg",
      formatLabel: "Broadcast-Ready Vector Chart SVG",
      standaloneValueUsd: 8,
      summary: "High-resolution licensed SVG chart comparing $0.45 domestic Pakistan RPM vs $7.50 Tier-1 diaspora RPM for videos/decks.",
      lens: "creator",
    },
    {
      artifactKey: "chart-cashflow",
      folder: "06-creator-media-pack",
      filename: "180-day-cash-trough-chart.svg",
      formatLabel: "Cash-Flow Trough Vector Chart SVG",
      standaloneValueUsd: 7,
      summary: "Visual 9-month cumulative working-capital cash-trough comparison across Work-for-Hire TV vs Hybrid Digital models.",
      lens: "creator",
    },
    {
      artifactKey: "skill",
      folder: "07-ai-agent-pack",
      filename: "SKILL.md",
      formatLabel: "Drop-In AI Advisor Skill",
      standaloneValueUsd: 10,
      summary: "Ready-to-import skill & system prompt for Claude Projects, Custom GPTs, Cursor, or Antigravity.",
      lens: "agent",
    },
    {
      artifactKey: "evals",
      folder: "07-ai-agent-pack",
      filename: "pakistan-media-economics-evals.jsonl",
      formatLabel: "16 Clean-Room AI Eval Scenarios",
      standaloneValueUsd: 10,
      summary: "Copyright-clean JSONL domain reasoning, unit-economics math & contract-trap evaluation benchmarks.",
      lens: "agent",
    },
  ],
};
