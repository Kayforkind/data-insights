import type { LeaderWing } from "../wing";

/**
 * Wing 01 — Sam Altman.
 *
 * Hand-curated from public sources: his own blog (fetched directly during
 * research), Wikipedia, Britannica, Forbes profiles, and the live story
 * archive. Life items follow the house rules: on the record or established
 * by serious profiles; nothing about health, home, or unannounced matters.
 */
export const samAltmanWing: LeaderWing = {
  slug: "sam-altman",
  wingNumber: 1,

  induction: {
    citation:
      "Sam Altman is in the hall because he turned a research bet into the public interface for frontier models — and made the control of that interface a live political and institutional question.",
    foundBecause:
      "He has held the center of the story archive for three straight seasons: launches, lawsuits, governance crises, and infrastructure bets all route through his name before they route anywhere else.",
    inductedFor:
      "Converting frontier research into the most-used AI surface on earth, then surviving the governance test that his own creation triggered.",
    repeatingMove:
      "Pick the platform where adoption compounds, then simplify the surface until everyone can touch it.",
    unresolvedQuestion:
      "Can governance, safety, and broad benefit keep pace with the deployment his strategy requires?",
    filmFirst:
      "The May 2023 Senate testimony — the moment the operator became a public question.",
    claimToTrack:
      "AI agents joining the workforce and materially changing company output.",
    lessonThatTravels:
      "Distribution is product: a simple surface on heavy infrastructure beats a demo behind glass.",
    lessonThatDoesNot:
      "The capital bet. His strategy is only copyable by those who can credibly raise at nation-state scale.",
  },

  plaque: {
    era: "Frontier AI · 2015–present",
    role: "CEO, OpenAI",
    tension: "Capability vs. control",
    disclaimer: "Analytical exhibit — not an endorsement",
  },

  heroObject: {
    title: "The Senate testimony — May 16, 2023",
    why: "The door to this wing: the moment a startup CEO became a public-policy figure, answering for the technology the hall inducts him for.",
    watchFor:
      "How he frames risk and benefit inside the same sentence — the operating tension of everything that followed.",
    studyState: "metadata only",
    url: "https://www.youtube.com/results?search_query=Sam+Altman+Senate+AI+testimony+May+2023+full",
  },

  life: {
    intro:
      "The person around the work, kept to what he has put on the record or reliable profiles have established. Where the record is thin, the room stays thin — that is the museum's respect, not a lack of content.",
    cabinet: [
      {
        label: "Origin",
        text: "Born April 22, 1985, in Chicago; raised in St. Louis, Missouri, where he has said he came out as gay as a teenager.",
        source: "Wikipedia · Britannica",
        url: "https://en.wikipedia.org/wiki/Sam_Altman",
      },
      {
        label: "First machine",
        text: "A Macintosh at eight years old — he has told the story of learning to program and take it apart before much else in his life was his to take apart.",
        source: "Biography.com profile",
        url: "https://www.biography.com/business-leaders/a65810455/sam-altman",
      },
      {
        label: "The bet at nineteen",
        text: "Left Stanford's computer science program in 2005 to build Loopt, a location-sharing app — the founding act of the operator record in the next room.",
        source: "Forbes profile",
        url: "https://www.forbes.com/profile/sam-altman/",
      },
      {
        label: "Partnership",
        text: "Married Oliver Mulherin in early 2024, confirming it publicly. His own blog thanks \"Ollie\" — \"he is incredible in every way and no one could ask for a better partner.\"",
        source: "blog.samaltman.com — Reflections (Jan 2025)",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        label: "The ranch he names",
        text: "He has written about someday retiring to \"our ranch watching the plants grow\" — the counterweight he himself puts against the work.",
        source: "blog.samaltman.com — Reflections (Jan 2025)",
        url: "https://blog.samaltman.com/reflections",
      },
    ],
    tasteObjects: [
      {
        thing: "Simple consumer surfaces on heavy infrastructure",
        where: "His own account of the ChatGPT launch — a demo built around what developers already loved in the API playground.",
        suggests: "A taste for the thinnest layer that lets everyone touch the machine.",
        doesNotProve: "That simplicity is the right mask for every hard technology.",
      },
      {
        thing: "Energy as a long-standing bet",
        where: "Backed fusion (Helion Energy) and fission (Oklo) for years before AI made power a binding constraint on his own company.",
        suggests: "He prices the physical inputs of intelligence, not just the models.",
        doesNotProve: "That any specific energy bet pays off.",
      },
      {
        thing: "Personal tail-risk preparation",
        where: "Told an interviewer on the record that he keeps guns, gold, potassium iodide, antibiotics, batteries, and water.",
        suggests: "He takes low-probability, high-impact scenarios seriously — the same instinct as his AGI work.",
        doesNotProve: "Anything about how he would act in a real crisis.",
      },
      {
        thing: "The essay habit",
        where: "A public blog maintained for over a decade — \"The Days Are Long But the Decades Are Short,\" \"How to Be Successful,\" \"The Intelligence Age.\"",
        suggests: "He thinks in public and revises in public.",
        doesNotProve: "That the published version matches the private view.",
      },
      {
        thing: "Convening builders",
        where: "Startup School lectures, YC batches, and the \"How to Start a Startup\" course that made his taste a public curriculum.",
        suggests: "Networks treated as a deliberate product, not a byproduct.",
        doesNotProve: "That the network stays loyal under stress — November 2023 tested it.",
      },
    ],
    images: [
      {
        src: "/api/inspiration/portrait/sam-altman",
        caption: "Official wing portrait — original illustration painted for this hall, not a photograph.",
        year: String(new Date().getFullYear()),
        source: "Painted by the Navigators portrait studio",
      },
    ],
    houseRules:
      "House rules: on the record, or established by serious profiles; family only at the level he has chosen to make public; health, home, and unannounced relationships stay out. Photo coverage is limited to licensed Commons material.",
  },

  claims: [
    {
      claim: "Made AI a mass consumer habit",
      who: "the market and the press",
      evidence:
        "ChatGPT reached roughly 100M weekly users within two months of launch and, by his own account, grew from 100M to more than 300M weekly actives during 2024.",
      counter: "Reach is not habit; retention and depth of use are still being tested against rivals.",
      status: "accepted",
    },
    {
      claim: "Is the defining operator of the AGI transition",
      who: "the press",
      evidence: "OpenAI shipped the models that defined each capability jump while he ran the company.",
      counter:
        "Research leadership was collective — Brockman, Sutskever, and hundreds of researchers — and rival labs run their own frontier programs.",
      status: "contested",
    },
    {
      claim: "Builds networks that outlive the first company",
      who: "this hall",
      evidence:
        "The YC presidency, an angel portfolio spanning Stripe, Reddit, Airbnb, and Instacart, and an OpenAI alumni network that keeps seeding the ecosystem.",
      counter: "YC's flywheel predates and exceeds any one president; networks are co-owned by their members.",
      status: "emerging",
    },
    {
      claim: "Safety talk and scale practice sit in unresolved tension",
      who: "critics and former colleagues",
      evidence:
        "The November 2023 board cited a trust deficit; safety researchers have departed; deployment keeps accelerating.",
      counter: "OpenAI's stated doctrine is that iterative deployment is itself the safety strategy.",
      status: "contested",
    },
  ],

  workRooms: [
    {
      id: "operator",
      role: "The operator",
      org: "Loopt",
      era: "2005–2012",
      story:
        "At nineteen he left Stanford to build Loopt, one of the first location-sharing apps — early to the idea, early to the phone platforms, and ultimately early in the way that does not pay: the app never broke out. Loopt sold to Green Dot in 2012 for about $43 million, a modest outcome by Silicon Valley standards and the most important number in this room. The exit funded the next fifteen years of choosing, and taught the pattern this wing keeps finding: he treats a mid-sized result as fuel, not as a verdict.",
      artifacts: [
        { title: "Loopt — location-sharing app", kind: "product", caption: "Founded 2005; sold to Green Dot for ~$43M in 2012." },
        { title: "\"Meet the Tech Innovator at the Heart of OpenAI\" — biography path", kind: "document", caption: "Career summaries trace Loopt as the founding operator chapter.", url: "https://builtin.com/articles/sam-altman" },
      ],
      pattern: "A modest exit treated as fuel — the result matters less than what it lets you choose next.",
      judgmentTest: "Loopt never became the category winner. The test of this era is not the product; it is what he did with a non-triumph.",
    },
    {
      id: "network",
      role: "The network builder",
      org: "Y Combinator",
      era: "2014–2019",
      story:
        "Paul Graham picked him to run Y Combinator at twenty-nine. He scaled the batch model, put Startup School on video, and turned the accelerator from a filter into a broadcast: the lectures, the essays, and the \"request for startups\" made YC's taste a public curriculum. The decade's most consequential founders passed through rooms he chaired. What the era really built was judgment at scale — an institution that could say no faster than any rival could say yes.",
      artifacts: [
        { title: "\"How to Start a Startup\" — Stanford lecture series", kind: "film", caption: "2014 course; his taste for building made public and rewatchable.", url: "https://www.youtube.com/results?search_query=Sam+Altman+How+to+Start+a+Startup+lecture+1", studyState: "metadata only" },
        { title: "Startup School", kind: "document", caption: "The YC curriculum he opened to anyone with a browser.", url: "https://www.startupschool.org" },
      ],
      pattern: "Turn private judgment into public curriculum and the network compounds without you in the room.",
      judgmentTest: "Choosing which bets get institutional amplification is the job; the measure is what the portfolio looked like five years later.",
    },
    {
      id: "platform",
      role: "The platform bet",
      org: "OpenAI",
      era: "2015 / 2019–present",
      story:
        "He co-founded OpenAI in 2015 as a nonprofit lab and took over as CEO in 2019, inheriting the impossible structure: a mission to benefit all of humanity, funded through a capped-profit compromise. Then ChatGPT — launched November 30, 2022 as a low-stakes demo around an API people already loved — became the fastest-adopted consumer product in history. By his own account the company grew from about 100 million to more than 300 million weekly users in a single year. The bet that frontier research needed a public interface turned out to be the defining product decision of the AI era.",
      artifacts: [
        { title: "ChatGPT launch — November 30, 2022", kind: "product", caption: "A demo around an existing behavior became the industry's front door." },
        { title: "\"Reflections\" — his own account of the launch era", kind: "memo", caption: "Written January 2025; the primary source for this room.", url: "https://blog.samaltman.com/reflections", studyState: "studied" },
      ],
      pattern: "A demo around an existing behavior beats a launch around a new one.",
      judgmentTest: "The capped-profit structure: could a mission survive the capital it required? The answer is still being written.",
    },
    {
      id: "governance",
      role: "The governance test",
      org: "OpenAI board crisis",
      era: "November 2023",
      story:
        "On a Friday he was fired by his own board on a video call from a Las Vegas hotel room. Within five days, roughly seven hundred of seven hundred seventy employees had signed a letter threatening to resign, and the board was rebuilt with him back as CEO. He later wrote the sentence this room is built around: it was \"a big failure of governance by well-meaning people, myself included.\" The crisis proved his leverage and exposed the design flaw at the same time — the control structure of the most important AI company failed exactly when it was needed.",
      artifacts: [
        { title: "OpenAI announces leadership transition — Nov 17, 2023", kind: "headline", caption: "The firing, published on openai.com; 5.7K points on Hacker News within hours.", url: "https://openai.com/blog/openai-announces-leadership-transition" },
        { title: "\"OpenAI board in discussions with Sam Altman to return as CEO\"", kind: "headline", caption: "The Verge, Nov 18, 2023 — the reversal mid-flight.", url: "https://www.theverge.com/2023/11/18/23967199/breaking-openai-board-in-discussions-with-sam-altman-to-return-as-ceo" },
      ],
      pattern: "Loyalty is load-bearing: the employees' letter did what contracts could not.",
      judgmentTest: "Trust between a board and a CEO is a system, not a sentiment. It failed, and was rebuilt under pressure.",
    },
    {
      id: "scale",
      role: "The scale question",
      org: "Infrastructure era",
      era: "2024–present",
      story:
        "The current room is about weight: the Stargate infrastructure program announced in January 2025, the Sora video model turned into a social app, agents moving from demos to products, and an essay — \"The Intelligence Age\" — that argues abundance is now an engineering problem. The capital requirements stopped resembling a startup and started resembling a nation-state project. The unresolved question of the wing lives here: he is building the fastest-deploying technology in history on top of governance structures still being improvised.",
      artifacts: [
        { title: "\"The Intelligence Age\"", kind: "memo", caption: "September 2024 — the abundance thesis in his own words.", url: "https://blog.samaltman.com/the-intelligence-age", studyState: "excerpted" },
        { title: "Sora 2 launch note", kind: "product", caption: "\"This feels to many of us like the 'ChatGPT for creativity' moment.\" — his own framing.", url: "https://blog.samaltman.com/", studyState: "excerpted" },
      ],
      pattern: "When intelligence is the product, energy and capital become the product too.",
      judgmentTest: "Whether broad benefit survives the concentration his strategy requires.",
    },
  ],

  vault: {
    timeline: [
      { year: "1985", event: "Born in Chicago; raised in St. Louis." },
      { year: "2005", event: "Leaves Stanford; founds Loopt." },
      { year: "2012", event: "Loopt sold to Green Dot for ~$43M." },
      { year: "2014", event: "President of Y Combinator." },
      { year: "2015", event: "Co-founds OpenAI as a nonprofit lab." },
      { year: "2019", event: "Becomes OpenAI CEO; capped-profit structure." },
      { year: "2022", event: "ChatGPT launches November 30." },
      { year: "2023", event: "Senate testimony in May; fired and reinstated in November." },
      { year: "2025", event: "Stargate infrastructure program; \"Reflections\" published." },
      { year: "2026", event: "Musk v. Altman suit dismissed (May); warns on AI concentration (Aug)." },
    ],
    built: {
      founded: ["Loopt (2005)", "OpenAI (co-founder, 2015)"],
      led: ["OpenAI (CEO, 2019–)", "Y Combinator (president, 2014–2019)"],
      funded: ["Helion Energy", "Oklo", "Retro Biosciences", "Worldcoin", "Reddit", "Airbnb", "Stripe", "Instacart (angel)"],
      convened: ["Startup School", "YC batches", "\"How to Start a Startup\" course"],
    },
    tested: [
      "Loopt's breakout failure — the product never won its category.",
      "The November 2023 governance crisis — trust failed at the top of the company.",
      "Musk v. Altman & OpenAI — the lawsuit was dismissed in May 2026.",
      "Safety-team departures against an accelerating deployment cadence.",
      "The capped-profit-to-for-profit conversion debate, still open.",
    ],
    unresolved: [
      "OpenAI's final corporate structure and what the mission weighs inside it.",
      "Who controls frontier deployment — the board question the crisis reopened.",
      "The energy footprint of the strategy he is committed to.",
      "Whether agents deliver material output change or another demo cycle.",
    ],
  },

  mind: {
    beliefs: [
      { belief: "The price of intelligence falls until everyone can afford it — \"Moore's Law for Everything.\"", tiedTo: "The compute scale-up behind every OpenAI model generation." },
      { belief: "Society co-evolves with tools; waiting for safety inside a lab is the riskier path.", tiedTo: "ChatGPT shipped as a public demo before anyone agreed it was safe to ship." },
      { belief: "Judge work on decade timescales — \"the days are long but the decades are short.\"", tiedTo: "Loopt → YC → OpenAI: each act read as an entry, not a verdict." },
      { belief: "Compute is an energy business.", tiedTo: "Helion, Oklo, and the Stargate infrastructure program." },
      { belief: "Most people under-bet; the system rewards those who don't.", tiedTo: "The \"How to Be Successful\" essays and the YC selection doctrine." },
      { belief: "The interface is the strategy.", tiedTo: "ChatGPT and Sora — thin public surfaces over heavy infrastructure." },
    ],
    quotes: [
      {
        text: "We are now confident we know how to build AGI as we have traditionally understood it.",
        venue: "blog.samaltman.com — \"Reflections\"",
        date: "January 2025",
        note: "The claim this wing tracks; the definition it leans on is not shared by the field.",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        text: "It's often two steps forward, one step back — and sometimes, one step forward and two steps back. There aren't really any handbooks or guideposts when you're doing original work.",
        venue: "blog.samaltman.com — \"Reflections\"",
        date: "January 2025",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        text: "A big failure of governance by well-meaning people, myself included.",
        venue: "blog.samaltman.com — \"Reflections\"",
        date: "January 2025",
        note: "His own retrospective on the November 2023 crisis.",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        text: "This feels to many of us like the \"ChatGPT for creativity\" moment.",
        venue: "Sora 2 launch note",
        date: "2025",
        url: "https://blog.samaltman.com/",
      },
      {
        text: "The overwhelming feeling is gratitude.",
        venue: "blog.samaltman.com — \"Reflections\"",
        date: "January 2025",
        url: "https://blog.samaltman.com/reflections",
      },
    ],
    contradictions: [
      {
        title: "The mission and the cap table",
        sideA: "OpenAI was founded as a nonprofit whose mission is to benefit all of humanity, with safety commitments in its charter.",
        sideB: "The capped-profit structure, a reported conversion toward a for-profit public benefit corporation, and capital requirements measured in hundreds of billions.",
        state: "The tension is structural, not rhetorical — it will be resolved in documents, not statements.",
      },
      {
        title: "Accountability and control",
        sideA: "He has publicly accepted accountability — \"myself included\" — for the governance failure.",
        sideB: "The governance redesign that followed the crisis was led by the CEO the board had removed.",
        state: "Both can be true at once; the visitor should hold them together rather than pick one.",
      },
    ],
    lessons: [
      {
        copyWhen: "You can pair frontier capability with the simplest public surface.",
        doNotCopyWhen: "Your technology needs a manual — the demo must teach itself or it will not spread.",
      },
      {
        copyWhen: "A mid-sized outcome can fund a bigger choice.",
        doNotCopyWhen: "The exit is the goal — his $43M mattered precisely because it was not.",
      },
      {
        copyWhen: "You treat governance as an engineering problem before the crisis arrives.",
        doNotCopyWhen: "You assume loyalty will arrive on schedule — November 2023 shows it arrives, but on its own clock.",
      },
    ],
  },

  ledger: {
    theirClaims: [
      {
        claim: "In 2025, we may see the first AI agents \"join the workforce\" and materially change the output of companies.",
        date: "Jan 2025 · Reflections",
        hit: "Measurable agent-driven output change at major companies.",
        status: "emerging",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        claim: "We are now confident we know how to build AGI as we have traditionally understood it.",
        date: "Jan 2025 · Reflections",
        hit: "Depends on a definition the field does not share.",
        status: "open",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        claim: "Superintelligence is \"a few thousand days\" away.",
        date: "Sept 2024 · The Intelligence Age",
        hit: "Systems outperforming top human teams across most cognitive work.",
        status: "open",
        url: "https://blog.samaltman.com/the-intelligence-age",
      },
      {
        claim: "A simple chat interface makes AI a daily habit for hundreds of millions.",
        date: "2022–2024 · the launch record",
        hit: "Sustained weekly active use at scale — 100M → 300M+ weekly actives.",
        status: "supported",
        url: "https://blog.samaltman.com/reflections",
      },
      {
        claim: "Falling intelligence costs produce broad abundance rather than concentration.",
        date: "2021 · Moore's Law for Everything",
        hit: "Distribution of AI's gains across income levels, not just within it.",
        status: "too vague",
        url: "https://blog.samaltman.com/moores-law-for-everything",
      },
    ],
    bronzeStrip:
      "5 public claims studied · 1 supported · 1 emerging · 2 open · 1 too vague to score yet",
  },

  studio: {
    intro:
      "A workshop off the main hall. Each exhibit translates one documented pattern of Altman's record into an experiment a small team could actually start. Market checks are brief public searches run live — a shallow check is a starting point, never a verdict.",
    ideas: [
      {
        name: "The Deploy-Learn Registry",
        problem: "Nobody can verify whether 'agents joined the workforce' actually happened — the claim lives in keynotes, not in auditable numbers.",
        build: "A public, per-company registry that logs which organizations deployed frontier AI into named workflows, what metric moved, and when — with sources, so the claim from the ledger room becomes scoreable.",
        trigger: "His own claim: \"agents will join the workforce and materially change the output of companies\" — a claim with no scoreboard.",
        audience: "Investors, journalists, and operators who need to separate deployment theater from deployment fact.",
        format: "Research media / data product",
        distribution: "Weekly digest + open API; journalists cite it as the neutral scoreboard.",
        risks: "Companies under-disclose; self-reported data skews positive; needs a strict evidence bar to stay credible.",
      },
      {
        name: "Governance Stress-Test Kits",
        problem: "Every AI lab, agency, and scale-up now faces the OpenAI 2023 scenario — and almost none has rehearsed it.",
        build: "Pre-negotiated board/CEO crisis playbooks: trust triggers, communication trees, employee-letter simulations, and a post-mortem template — packaged as an executable rehearsal, not a PDF.",
        trigger: "The November 2023 exhibit: \"a big failure of governance by well-meaning people, myself included.\"",
        audience: "Boards, general counsels, and founders of frontier-adjacent companies.",
        format: "Service / playbook product",
        distribution: "Direct to boards and GC networks; case studies from public crises as the syllabus.",
        risks: "Sells fear as much as value; must stay scenario-neutral and vendor-free to be taken seriously.",
      },
      {
        name: "Energy-for-Compute Exchange",
        problem: "AI buildouts are energy-constrained, while firm clean-power supply sits behind slow, bespoke procurement.",
        build: "A structured marketplace matching training clusters with firm renewable PPAs and grid slots — standardized contracts, availability scoring, and queue transparency.",
        trigger: "His long energy bets (Helion, Oklo) plus the Stargate-scale infrastructure program he now needs to feed.",
        audience: "Datacenter developers, utilities, and AI infrastructure teams.",
        format: "Marketplace",
        distribution: "Two-sided launch through existing PPA brokers and one anchor AI lab.",
        risks: "Regulated-market complexity; disintermediation resistance; requires real liquidity to matter.",
      },
      {
        name: "The Interface-First Studio",
        problem: "Teams build the heavy system first and bolt on a UI later — the ChatGPT lesson says the surface decides adoption.",
        build: "A product studio that starts every engagement from the thinnest possible surface over the client's hard system, and only then decides what infrastructure to build.",
        trigger: "The platform-bet room: a demo around an existing behavior (the playground) beat a launch around a new one.",
        audience: "Deep-tech companies with strong tech and weak adoption.",
        format: "Design practice",
        distribution: "Published teardown series as marketing; engagements through founder networks.",
        risks: "Hard to scope; clients may resist surface-first constraints; success depends on taste, which doesn't scale.",
      },
    ],
  },

  archive: {
    grade:
      "Substantial on public work · Thin on private incentives · Life record limited to what he has disclosed · Video evidence is method-labeled and never presented as watched without caption or browser study data",
    gaps: [
      "Provider reality is visible above: YouTube metadata is not a watched film. A video becomes transcript evidence only when a caption/worker path returns bounded notes; the latest stored run had none.",
      "The browser worker is opt-in and machine-bound. The public web deployment cannot borrow an editor's Chrome session; it needs its own worker with Chrome + Browser Bridge, or an official API key.",
      "X/Twitter direct posts require either the X API or an explicitly provisioned OpenCLI browser worker. Without either, only web/news discovery can surface links and quoted snippets.",
      "Reddit direct posts/comments require an approved API client or an explicitly provisioned browser worker; public JSON is a best-effort fallback and not a representative sample.",
      "Private incentives — investor positions, board duties, personal finances — are not part of the public record and are therefore absent, not hidden.",
      "Photo coverage is limited to licensed Commons material.",
    ],
  },

  takeWithYou: {
    pattern:
      "Pair frontier research with the simplest possible public surface, then let adoption fund the next scale.",
    film: "The May 2023 Senate testimony — watch how risk and benefit share a sentence.",
    claimToTrack: "Agents joining the workforce in 2025 — track enterprise agent deployment, not demos.",
    ideaToTest: "The Contrarian Ledger from the studio — a public scoreboard for exactly the claims above.",
    openQuestion:
      "Can a company building frontier AI stay both fast and accountable — and what happens to the mission if it can't?",
  },
};
