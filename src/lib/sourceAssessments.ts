import type { SourceId, Topic } from "./types";

// ---- Source assessment model ----
// Documents every source we review, with coverage, reliability, cadence,
// and access method — shown on the dashboard source registry.

export interface SourceAssessment {
  id: SourceId;
  /** What topics/domains this source tends to cover. */
  coverage: Topic[];
  /** One-line description of what the source is. */
  description: string;
  /** Signal quality, editorial stance, known biases. */
  reliability: {
    type: "community-curated" | "editorial" | "peer-reviewed" | "algorithmic";
    bias: string;
    quality: "high" | "medium" | "variable";
    notes: string;
  };
  /** How often the source publishes new content. */
  cadence: "real-time" | "hourly" | "daily" | "weekly";
  /** How we access it — API, protocol, auth, rate limits, failure mode. */
  access: {
    method: string;
    auth: string;
    rateLimit: string;
    failureMode: string;
  };
}

export const SOURCE_ASSESSMENTS: SourceAssessment[] = [
  {
    id: "hackernews",
    coverage: [
      "Artificial Intelligence",
      "Open Source",
      "Developer Tools",
      "Startups & Funding",
      "Cybersecurity",
    ],
    description:
      "Y Combinator's community-curated link board — the de facto front page of the builder and startup internet.",
    reliability: {
      type: "community-curated",
      bias: "Lean technical, startup-founder, Silicon-Valley-centric. Rewards depth and novelty over sentiment.",
      quality: "high",
      notes:
        "Upvote ranking filters for genuinely interesting work. Comment threads often surface expert critique. Tends to over-index on developer tooling and under-index on non-English markets.",
    },
    cadence: "real-time",
    access: {
      method: "Firebase JSON REST API",
      auth: "None (public)",
      rateLimit: "Unofficial; ~1 req/sec recommended",
      failureMode: "Rate-limit or transient 5xx — gracefully skipped.",
    },
  },
  {
    id: "github",
    coverage: [
      "Open Source",
      "Developer Tools",
      "Artificial Intelligence",
      "Cybersecurity",
    ],
    description:
      "GitHub's Search REST API used as a trending proxy — recently pushed, high-star repositories across all languages.",
    reliability: {
      type: "algorithmic",
      bias: "Reflects developer activity, not user adoption. Star counts are cumulative and gaming-resistant but not immune.",
      quality: "high",
      notes:
        "Stars are a strong proxy for developer mindshare. Does not capture private repos or unstarred-but-active projects. Language distribution is self-declared by repo owners.",
    },
    cadence: "real-time",
    access: {
      method: "GitHub Search REST API (repositories)",
      auth: "None for low-volume reads (60 req/hr unauthenticated)",
      rateLimit: "60 req/hr without token, 5,000 with token",
      failureMode: "Rate limit → gracefully skipped.",
    },
  },
  {
    id: "arxiv-ai",
    coverage: ["Artificial Intelligence", "Research"],
    description:
      "ArXiv cs.AI RSS — preprints in Artificial Intelligence, the primary preprint venue for AI/ML research.",
    reliability: {
      type: "peer-reviewed",
      bias: "Research-frontier; preprints are not yet peer-reviewed. Strong selection bias toward novel methods over applied/production work.",
      quality: "variable",
      notes:
        "High signal for where the frontier is moving, but many results don't generalize. Author self-selection biases toward academic and big-lab research. Use as a leading indicator, not a product roadmap.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "Reasonable use; no documented hard limit",
      failureMode: "Feed temporarily empty or slow — gracefully skipped.",
    },
  },
  {
    id: "arxiv-robotics",
    coverage: ["Robotics", "Research"],
    description:
      "ArXiv cs.RO RSS — preprints in Robotics, covering control, perception, manipulation, and embodied AI.",
    reliability: {
      type: "peer-reviewed",
      bias: "Academic frontier; simulation-heavy results may not transfer to real hardware. Tends toward method papers over systems papers.",
      quality: "variable",
      notes:
        "Excellent for spotting emerging techniques (sim-to-real, new actuators, locomotion). Real-world deployment claims should be treated skeptically — many results are lab-only.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "Reasonable use; no documented hard limit",
      failureMode: "Feed temporarily empty or slow — gracefully skipped.",
    },
  },
  {
    id: "ieee-spectrum",
    coverage: [
      "Robotics",
      "Hardware & Chips",
      "Research",
      "Artificial Intelligence",
    ],
    description:
      "IEEE Spectrum — the flagship magazine of the IEEE, covering engineering, technology, and applied research.",
    reliability: {
      type: "editorial",
      bias: "Professional-engineer audience; technically rigorous, slightly conservative. Favors established research and industry milestones over hype.",
      quality: "high",
      notes:
        "Strong on hardware, semiconductors, and robotics. Less coverage of software-only and consumer trends. Editorial standards are high — content is curated and fact-checked.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed structure changes or 5xx — gracefully skipped.",
    },
  },
  {
    id: "producthunt",
    coverage: [
      "Startups & Funding",
      "Consumer Tech",
      "Developer Tools",
      "Artificial Intelligence",
    ],
    description:
      "Product Hunt — daily curation of new products and launches, with a strong startup and builder community.",
    reliability: {
      type: "community-curated",
      bias: "Early-stage startup and indie-hacker centered. Products are submitted by makers, so coverage skews toward self-promoted launches.",
      quality: "medium",
      notes:
        "Good for spotting new product patterns and emerging categories (especially AI tools). Voting can be gamed by coordinated launches. Not representative of enterprise or non-startup product activity.",
    },
    cadence: "daily",
    access: {
      method: "Atom feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "techcrunch",
    coverage: [
      "Startups & Funding",
      "Artificial Intelligence",
      "Consumer Tech",
      "Hardware & Chips",
    ],
    description:
      "TechCrunch — leading technology news outlet focused on startups, funding rounds, and product launches.",
    reliability: {
      type: "editorial",
      bias: "Venture-capital and startup-centric. Tends to amplify funding narratives. Sensational headlines; verify claims independently.",
      quality: "medium",
      notes:
        "Strong for funding and M&A signal. Breaking news is often accurate but shallow. Opinion pieces and sponsored content are not always clearly separated.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "thehackernews",
    coverage: ["Cybersecurity", "Research"],
    description:
      "The Hacker News — cybersecurity news outlet covering breaches, vulnerabilities, malware, and threat intelligence.",
    reliability: {
      type: "editorial",
      bias: "Security-practitioner and vendor-influenced. Prioritizes headline-worthy threats. Some sponsored content from security vendors.",
      quality: "high",
      notes:
        "Reliable for CVE and breach reporting. Good coverage of active exploitation. Vendor-neutral in reporting but ad-adjacent in presentation.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (Feedburner)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feedburner outage or 5xx — gracefully skipped.",
    },
  },
  {
    id: "reddit",
    coverage: [
      "Consumer Tech",
      "Artificial Intelligence",
      "Cybersecurity",
      "Developer Tools",
    ],
    description:
      "Reddit winners from desks we already publish (programming, AI, netsec, startups, games, space, …), plus r/technology, r/science, r/netsec JSON. Meme-frontpage posts are dropped.",
    reliability: {
      type: "community-curated",
      bias: "Subreddit-dependent. r/technology leans populist-consumer; r/netsec is practitioner-grade; r/science is link-to-journal. Hivemind dynamics can amplify or suppress stories non-transparently.",
      quality: "variable",
      notes:
        "Variable by subreddit. High engagement ≠ high quality. Reddit's JSON API soft-blocks datacenter IPs, so this source frequently degrades — treated as best-effort.",
    },
    cadence: "real-time",
    access: {
      method: "OpenCLI popular (desk-filtered) plus JSON API top/day",
      auth: "None (public, but IP-sensitive)",
      rateLimit: "Undocumented; datacenter IPs are soft-blocked",
      failureMode: "IP block returns HTML instead of JSON — detected and skipped.",
    },
  },
  {
    id: "verge",
    coverage: ["Consumer Tech", "Artificial Intelligence", "Hardware & Chips"],
    description:
      "The Verge — consumer technology and culture publication covering products, platforms, and the companies behind them.",
    reliability: {
      type: "editorial",
      bias: "Consumer-first perspective. Strong on product launches, platform policy, and big-tech strategy. Less depth on developer/infra topics.",
      quality: "high",
      notes:
        "High editorial standards and original reporting. Reviews are thorough. Coverage skews toward consumer impact over technical depth.",
    },
    cadence: "hourly",
    access: {
      method: "Atom feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "engadget",
    coverage: ["Consumer Tech", "Hardware & Chips", "Artificial Intelligence"],
    description:
      "Engadget — consumer technology news and reviews covering gadgets, gaming, and industry product launches.",
    reliability: {
      type: "editorial",
      bias: "Consumer-electronics and gadget-first. Less analytical than The Verge; more product-cycle driven.",
      quality: "medium",
      notes:
        "Reliable for product-launch timing and specs. Less depth on the implications. Good for catching consumer hardware signals that technical sources miss.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "canary-media",
    coverage: ["Climate Tech"],
    description:
      "Canary Media — specialized climate-tech journalism covering the energy transition, clean tech, and decarbonization.",
    reliability: {
      type: "editorial",
      bias: "Climate-solutions advocate perspective. Pro-renewable, pro-transition; critical of greenwashing. Corporate-backed but editorially independent.",
      quality: "high",
      notes:
        "Excellent for climate-tech market signals, policy analysis, and project-finance tracking. Deep expertise — reporters have industry backgrounds. Does not cover climate denial or skeptic framing.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "carbon-brief",
    coverage: ["Climate Tech", "Research"],
    description:
      "Carbon Brief — data-driven climate science and policy analysis, with deep-dive explainers and research summaries.",
    reliability: {
      type: "editorial",
      bias: "Science-based, pro-climate-action. Rigorous and peer-review-literate; favors evidence over narrative.",
      quality: "high",
      notes:
        "Outstanding for research-level climate signals, carbon budgets, and attribution studies. More analytical and slower than news feeds. UK-centric in policy coverage.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "stat-news",
    coverage: ["Biotech & Health"],
    description:
      "STAT News — specialized health-tech and biotech journalism covering pharma, medtech, and health-policy.",
    reliability: {
      type: "editorial",
      bias: "Healthcare-industry and patient-centric. Critical of pharma where warranted; pro-science and pro-innovation.",
      quality: "high",
      notes:
        "Top-tier biotech journalism. Strong on clinical-trial analysis, FDA decisions, and health-tech business dynamics. Does not cover basic research as deeply as ArXiv.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "gen-biotech",
    coverage: ["Biotech & Health", "Startups & Funding"],
    description:
      "GEN (Genetic Engineering & Biotechnology News) — biotech & pharma trade coverage of therapeutics, clinical trials, genomics, and bioprocessing.",
    reliability: {
      type: "editorial",
      bias: "Biotech-industry-trade perspective focused on translational R&D, drug pipelines, and biopharma milestones.",
      quality: "high",
      notes:
        "Edge-reliable primary RSS replacement for WAF-blocked Fierce Biotech. Complements STAT and Endpoints News cleanly.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (genengnews.com/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "endpoints",
    coverage: ["Biotech & Health"],
    description:
      "Endpoints News — biotech and pharma trade coverage of trials, FDA decisions, and deal flow.",
    reliability: {
      type: "editorial",
      bias: "Industry-trade and investor-adjacent. Strong on clinical and regulatory process; less patient-advocacy framing than STAT.",
      quality: "high",
      notes:
        "Complements STAT and Fierce Biotech. Best for trial readouts, FDA calendar, and biopharma M&A. Paywall on some articles; the RSS teaser is the licensed surface we use.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (endpoints.news/feed)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "CloudFront may 403 a non-browser UA — ingest retries with a browser UA, then skips.",
    },
  },
  {
    id: "youtube",
    coverage: [
      "Artificial Intelligence",
      "Consumer Tech",
      "Startups & Funding",
    ],
    description:
      "YouTube winners this week — high-view videos in AI and startups, pulled through OpenCLI and filed on existing desks. Gaming and security winners still come from Reddit desks.",
    reliability: {
      type: "community-curated",
      bias: "View-count is popularity, not quality. Creator incentives skew toward watch-time.",
      quality: "variable",
      notes:
        "Used as engagement and idea-context, not as a substitute for editorial sources. Top comments attach to the story for the idea engine.",
    },
    cadence: "daily",
    access: {
      method: "OpenCLI YouTube search (views, past week)",
      auth: "None for public search; login optional",
      rateLimit: "Browser session; one command at a time",
      failureMode: "Adapter timeout or empty results — skipped until the next tick.",
    },
  },
  {
    id: "instagram",
    coverage: ["Consumer Tech", "Startups & Funding"],
    description:
      "Instagram explore posts that are currently winning, kept only when they map to a desk we already publish.",
    reliability: {
      type: "algorithmic",
      bias: "Explore is personalized and visual-first. Login may be required.",
      quality: "variable",
      notes:
        "Captions are capped. Comments are not scraped in bulk — a short audience pulse is stored for idea generation.",
    },
    cadence: "daily",
    access: {
      method: "OpenCLI Instagram explore",
      auth: "Logged-in browser session when the adapter requires it",
      rateLimit: "Browser session; one command at a time",
      failureMode: "Login wall or empty explore — source marked failed, rest of ingest continues.",
    },
  },
  {
    id: "defiant",
    coverage: ["Web3 & Crypto"],
    description:
      "The Defiant — DeFi and Web3 journalism covering protocols, stablecoins, governance, and on-chain analytics.",
    reliability: {
      type: "editorial",
      bias: "DeFi-native and crypto-literate. Pro-decentralization; critical of TradFi where relevant. Less speculative-hype, more protocol-level.",
      quality: "medium",
      notes:
        "Good for DeFi protocol analysis and on-chain signals. Less coverage of BTC price-action or NFT speculation. Coverage depth varies by author.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "spacenews",
    coverage: ["Space Tech"],
    description:
      "SpaceNews — the leading trade publication for the global space industry, covering launches, satellites, policy, and contracts.",
    reliability: {
      type: "editorial",
      bias: "Space-industry trade perspective. Pro-commercial-space; thorough on policy and procurement. DC-centric in regulatory coverage.",
      quality: "high",
      notes:
        "The definitive source for space-industry business signals — contracts, launches, regulatory. Strong on government (NASA, DoD, FAA) and commercial (SpaceX, Blue Origin) equally. Less technical depth on engineering.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "openai-news",
    coverage: ["Artificial Intelligence", "Research", "Developer Tools"],
    description:
      "OpenAI News — primary lab announcements covering frontier models, API releases, safety research, and enterprise deployments.",
    reliability: {
      type: "editorial",
      bias: "First-party lab announcements; reflects OpenAI's framing. High primary-source accuracy for release specs and dates.",
      quality: "high",
      notes:
        "Direct primary source that eliminates 2–6 hour secondary-press lag on major model and API shifts.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (openai.com/news/rss.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "deepmind-blog",
    coverage: ["Artificial Intelligence", "Research", "Biotech & Health"],
    description:
      "Google DeepMind Blog — primary frontier AI research milestones, Gemini & AlphaFold advances, and technical releases.",
    reliability: {
      type: "peer-reviewed",
      bias: "First-party research lab blog; emphasizes breakthrough capability milestones and peer-reviewed publications.",
      quality: "high",
      notes:
        "High-conviction technical primary source for foundational AI, biology, robotics, and reasoning models.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (deepmind.google/blog/rss.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "huggingface-blog",
    coverage: ["Artificial Intelligence", "Open Source", "Developer Tools"],
    description:
      "Hugging Face Blog — open-weight models, inference tooling, datasets, benchmarks, and applied ML engineering deep dives.",
    reliability: {
      type: "editorial",
      bias: "Open-source ML ecosystem perspective; practitioner-focused with reproducible code and weights.",
      quality: "high",
      notes:
        "Premier signal for open-weight model adoption, quantization, agents, and local inference wedges.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (huggingface.co/blog/feed.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "simon-willison",
    coverage: ["Artificial Intelligence", "Developer Tools", "Open Source"],
    description:
      "Simon Willison's Weblog — high-signal practitioner engineering notes on LLMs, SQLite, browser tools, and AI security.",
    reliability: {
      type: "editorial",
      bias: "Independent engineer perspective; pragmatic, skeptical, focused on real-world developer workflows.",
      quality: "high",
      notes:
        "Consistently spots practical LLM capabilities, prompt-injection risks, and micro-tool patterns early.",
    },
    cadence: "daily",
    access: {
      method: "Atom feed (simonwillison.net/atom/everything/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "cloudflare-blog",
    coverage: ["Developer Tools", "Cybersecurity", "Hardware & Chips"],
    description:
      "Cloudflare Blog — deep systems engineering, global Internet traffic telemetry, post-quantum cryptography, and edge infra releases.",
    reliability: {
      type: "editorial",
      bias: "First-party infrastructure vendor blog, backed by empirical Internet-scale security and traffic data.",
      quality: "high",
      notes:
        "Outstanding source for DDoS trends, BGP/DNS shifts, edge compute, and practical cryptography milestones.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (blog.cloudflare.com/rss/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "github-blog",
    coverage: ["Open Source", "Developer Tools", "Cybersecurity"],
    description:
      "The GitHub Blog — official engineering, AI coding workflows, supply-chain security, and open-source ecosystem reports.",
    reliability: {
      type: "editorial",
      bias: "First-party platform announcements plus ecosystem-wide engineering telemetry.",
      quality: "high",
      notes:
        "Direct primary signal for CI/CD, Copilot/agentic coding, SBOMs, and software supply-chain shifts.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (github.blog/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "lobsters",
    coverage: ["Open Source", "Developer Tools", "Cybersecurity"],
    description:
      "Lobsters — invite-only, tag-curated computing community focused on systems engineering, security, compilers, and infrastructure.",
    reliability: {
      type: "community-curated",
      bias: "Senior systems-engineer readership; low hype, high technical rigor, strong preference for primary writeups.",
      quality: "high",
      notes:
        "Edge-reliable developer community surface with consistently higher signal-to-noise than general social boards.",
    },
    cadence: "real-time",
    access: {
      method: "RSS 2.0 feed (lobste.rs/rss)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "cisa-kev",
    coverage: ["Cybersecurity"],
    description:
      "CISA Known Exploited Vulnerabilities (KEV) — authoritative US government catalog of actively exploited CVEs with federal remediation deadlines.",
    reliability: {
      type: "editorial",
      bias: "Official US cybersecurity agency catalog; zero hype, strictly confirmed active in-the-wild exploitation.",
      quality: "high",
      notes:
        "Gold-standard primary feed for high-conviction B2B security, MSP patching, and compliance startup ideas.",
    },
    cadence: "daily",
    access: {
      method: "Official CISA JSON feed (known_exploited_vulnerabilities.json)",
      auth: "None (public)",
      rateLimit: "Cached via HTTP 304 conditional validators",
      failureMode: "Timeout or upstream outage — gracefully skipped.",
    },
  },
  {
    id: "krebs-security",
    coverage: ["Cybersecurity"],
    description:
      "Krebs on Security — investigative cybersecurity reporting covering breaches, cybercrime infrastructure, and enterprise defense.",
    reliability: {
      type: "editorial",
      bias: "Independent investigative journalist; deep primary-source verification, zero vendor pay-to-play.",
      quality: "high",
      notes:
        "Frequently breaks major enterprise breaches, identity-fraud rings, and supply-chain vulnerabilities first.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (krebsonsecurity.com/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "bleepingcomputer",
    coverage: ["Cybersecurity", "Developer Tools"],
    description:
      "BleepingComputer — rapid operational reporting on ransomware groups, zero-days, enterprise patch alerts, and cloud incidents.",
    reliability: {
      type: "editorial",
      bias: "Operational security desk; fast, concrete technical indicators for IT admins and security teams.",
      quality: "high",
      notes:
        "Strong real-time coverage of active enterprise exploitation and patch advisories.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (bleepingcomputer.com/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "arstechnica",
    coverage: ["Artificial Intelligence", "Cybersecurity", "Hardware & Chips", "Space Tech"],
    description:
      "Ars Technica — deeply reported technology, science, semiconductor, security, and tech-policy journalism.",
    reliability: {
      type: "editorial",
      bias: "Technically literate editorial room; strong on court filings, telecom/AI regulation, and hardware architecture.",
      quality: "high",
      notes:
        "Bridges technical depth with legal, antitrust, and policy analysis that directly impacts founders.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (feeds.arstechnica.com/arstechnica/index)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "mit-tech-review",
    coverage: ["Artificial Intelligence", "Research", "Biotech & Health", "Climate Tech"],
    description:
      "MIT Technology Review — authoritative analysis of emerging AI, biotech, energy, and deep-tech commercialization.",
    reliability: {
      type: "editorial",
      bias: "Research-and-commercialization lens; skeptical of vaporware, focused on multi-year structural shifts.",
      quality: "high",
      notes:
        "High editorial bar for distinguishing real engineering breakthroughs from hype cycles.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (technologyreview.com/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "ftc-press",
    coverage: ["Startups & Funding", "Cybersecurity", "Artificial Intelligence"],
    description:
      "US Federal Trade Commission (FTC) Press Releases — primary regulatory enforcement actions on antitrust, AI claims, data privacy, and SaaS billing.",
    reliability: {
      type: "editorial",
      bias: "Official US federal regulatory announcements; primary legal record of enforcement priorities.",
      quality: "high",
      notes:
        "Direct regulatory trigger feed that surfaces concrete compliance wedges and market shifts before commentary arrives.",
    },
    cadence: "daily",
    access: {
      method: "Official FTC RSS 2.0 feed (ftc.gov/feeds/press-release.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "npr-politics",
    coverage: ["Startups & Funding", "Artificial Intelligence", "Climate Tech"],
    description:
      "NPR Politics — primary US national politics, congressional legislation, executive orders, Supreme Court rulings, and macroeconomic policy reporting.",
    reliability: {
      type: "editorial",
      bias: "Public-radio national newsroom; fact-checked institutional reporting centered on US federal governance and policy consequences.",
      quality: "high",
      notes:
        "Surfaces high-impact legislative, tariff, and regulatory shifts with broad human reader and search-engine engagement.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (feeds.npr.org/1014/rss.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "thehill",
    coverage: ["Startups & Funding", "Cybersecurity", "Artificial Intelligence"],
    description:
      "The Hill — rapid Washington policy, congressional committee action, White House briefings, defense/tech legislation, and regulatory updates.",
    reliability: {
      type: "editorial",
      bias: "Capitol Hill beltway beat reporting; fast legislative tracking across both parties and federal agencies.",
      quality: "high",
      notes:
        "High cadence on AI regulation, antitrust bills, federal budgets, and national-security tech policy.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (thehill.com/news/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "politico",
    coverage: ["Startups & Funding", "Artificial Intelligence", "Cybersecurity"],
    description:
      "Politico — deep policy, elections, trade, antitrust, and institutional power reporting across Washington and global capitals.",
    reliability: {
      type: "editorial",
      bias: "Policy-insider lens; prioritizes legislative negotiations, executive strategy, and industry-government friction.",
      quality: "high",
      notes:
        "Consistently breaks regulatory, trade, and legislative developments before broader market repricing.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (rss.politico.com/politics-news.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "bbc-world",
    coverage: ["Startups & Funding", "Climate Tech", "Cybersecurity"],
    description:
      "BBC News World — global geopolitical developments, international diplomacy, sovereign policy shifts, trade corridors, and macro shocks.",
    reliability: {
      type: "editorial",
      bias: "International public broadcaster; broad non-US geographic footprint across Europe, Asia, MENA, Africa, and the Americas.",
      quality: "high",
      notes:
        "Balances US-heavy tech feeds with authoritative global macro, diplomatic, and supply-chain reporting.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (feeds.bbci.co.uk/news/world/rss.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "digg",
    coverage: [
      "Artificial Intelligence",
      "Developer Tools",
      "Startups & Funding",
      "Research",
      "Consumer Tech",
    ],
    description:
      "Digg — relaunched multi-source intelligence aggregator clustering 15–110+ primary outlets per story across AI, Tech, World Business, and Science.",
    reliability: {
      type: "community-curated",
      bias: "Blends editorial/AI multi-publisher clustering with community Digg upvotes; highlights high-velocity cross-outlet consensus stories.",
      quality: "high",
      notes:
        "Each cluster surfaces a synthesized teaser plus exact corroborated source counts (#source-posts) and community upvotes, giving high early-signal density without paywalls.",
    },
    cadence: "hourly",
    access: {
      method: "Public SSR HTML verticals (digg.com/ai, /tech, /world-business, /science; robots.txt Allow: /)",
      auth: "None (public)",
      rateLimit: "Polite hourly polling with ETag / HTTP 304 cursors",
      failureMode: "Vertical unavailable or markup changed — gracefully skipped.",
    },
  },
  {
    id: "rest-of-world",
    coverage: ["Startups & Funding", "Artificial Intelligence", "Consumer Tech", "Hardware & Chips"],
    description:
      "Rest of World — non-Western technology, startup ecosystems, digital labor, fintech, and industrial policy across Asia, Latin America, Africa, and MENA.",
    reliability: {
      type: "editorial",
      bias: "Deliberately focuses outside Silicon Valley; strong on emerging-market tech adoption, mobile payments, and cross-border platforms.",
      quality: "high",
      notes: "High originality — surfaces breakout business models and regulatory trends months before US trade press notices.",
    },
    cadence: "daily",
    access: {
      method: "RSS 2.0 feed (restofworld.org/feed/latest/)",
      auth: "None (public)",
      rateLimit: "Polite hourly polling with ETag cursors",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "sifted",
    coverage: ["Startups & Funding", "Artificial Intelligence", "Climate Tech", "Developer Tools"],
    description:
      "Sifted — Financial Times-backed European startup, venture capital, deep-tech, and EU AI Act ecosystem reporting.",
    reliability: {
      type: "editorial",
      bias: "European founder and investor lens across London, Paris, Berlin, Stockholm, and Amsterdam.",
      quality: "high",
      notes: "Essential counterbalance to Bay Area startup coverage; strong on European deep tech and sovereign AI.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (sifted.eu/feed)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "nikkei-asia",
    coverage: ["Hardware & Chips", "Startups & Funding", "Artificial Intelligence", "Climate Tech"],
    description:
      "Nikkei Asia — authoritative East & Southeast Asia semiconductor supply-chain, manufacturing, capital markets, and trade coverage.",
    reliability: {
      type: "editorial",
      bias: "Tokyo-anchored Asian business and industrial supply-chain perspective (Japan, Taiwan, South Korea, China, ASEAN, India).",
      quality: "high",
      notes: "Often breaks TSMC, Kioxia, Sony, Samsung, and EV battery manufacturing shifts first.",
    },
    cadence: "hourly",
    access: {
      method: "RDF/RSS 1.0 feed (asia.nikkei.com/rss/feed/nar)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "dw-world",
    coverage: ["Climate Tech", "Cybersecurity", "Startups & Funding"],
    description:
      "DW (Deutsche Welle) — German public international broadcaster covering European Union regulation, energy transition, defense, and world affairs.",
    reliability: {
      type: "editorial",
      bias: "European public-service newsroom with broad coverage across EU institutions, Africa, Asia, and Latin America.",
      quality: "high",
      notes: "Strong coverage of EU digital regulation, industrial competitiveness, and international diplomacy.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (rss.dw.com/xml/rss-en-all)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "france24",
    coverage: ["Climate Tech", "Startups & Funding", "Cybersecurity"],
    description:
      "France 24 — international news desk covering Europe, Africa, the Middle East, sovereign policy, and global macro developments.",
    reliability: {
      type: "editorial",
      bias: "Paris-based global newsroom; especially strong on Francophone Africa, EU policy, and Mediterranean/Middle East diplomacy.",
      quality: "high",
      notes: "Supplies verified feed photography and fast wire-grade international breaking coverage.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (france24.com/en/rss)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "aljazeera",
    coverage: ["Climate Tech", "Startups & Funding", "Cybersecurity"],
    description:
      "Al Jazeera — global affairs, Middle East, South Asia, Africa, energy markets, and Global South economic & political developments.",
    reliability: {
      type: "editorial",
      bias: "Doha-based international network offering perspectives under-covered by US/UK wire services.",
      quality: "high",
      notes: "Sports scores are automatically filtered out by the founder relevance gate so macro and geopolitical signals stay clean.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (aljazeera.com/xml/rss/all.xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "scmp",
    coverage: ["Hardware & Chips", "Artificial Intelligence", "Startups & Funding", "Climate Tech"],
    description:
      "South China Morning Post (SCMP) — Greater China and Asia-Pacific technology, AI labs, EVs, energy grids, and cross-border trade reporting.",
    reliability: {
      type: "editorial",
      bias: "Hong Kong-based newsroom with deep on-the-ground reporting on Chinese tech giants, chip policy, and APAC infrastructure.",
      quality: "high",
      notes: "Rich feed photography and early coverage of Asian power-grid, AI chip, and trade developments.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (scmp.com/rss/91/feed)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "cna-asia",
    coverage: ["Startups & Funding", "Artificial Intelligence", "Cybersecurity"],
    description:
      "CNA (Channel NewsAsia) — Singapore and ASEAN/Indo-Pacific business, trade policy, sovereign tech, and regional security reporting.",
    reliability: {
      type: "editorial",
      bias: "Singapore-anchored regional newsroom covering ASEAN, East Asia, India, and Australia.",
      quality: "high",
      notes: "Clean public RSS with photography; strong on Southeast Asian fintech, shipping corridors, and regional policy.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "nature-news",
    coverage: ["Research", "Biotech & Health", "Quantum Computing", "Climate Tech", "Artificial Intelligence"],
    description:
      "Nature — flagship peer-reviewed science journal and newsroom covering breakthroughs in biology, physics, materials, AI, and climate.",
    reliability: {
      type: "editorial",
      bias: "Peer-reviewed scientific rigor; prioritizes landmark primary papers and global research policy.",
      quality: "high",
      notes: "World-class scientific signal for biotech, quantum, energy storage, and frontier computing.",
    },
    cadence: "daily",
    access: {
      method: "RDF/RSS 1.0 feed (nature.com/nature.rss)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "quanta",
    coverage: ["Research", "Quantum Computing", "Artificial Intelligence", "Biotech & Health"],
    description:
      "Quanta Magazine — Simons Foundation editorial publication illuminating deep breakthroughs in computer science, mathematics, physics, and biology.",
    reliability: {
      type: "editorial",
      bias: "Long-form conceptual science journalism; low volume, extraordinarily high signal per piece.",
      quality: "high",
      notes: "Ideal fuel for first-principles technical insights and frontier innovation ideas.",
    },
    cadence: "weekly",
    access: {
      method: "RSS 2.0 feed (quantamagazine.org/feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "phys-org",
    coverage: ["Research", "Hardware & Chips", "Robotics", "Climate Tech", "Space Tech", "Quantum Computing"],
    description:
      "Phys.org — rapid global university and national-lab R&D wire spanning nanotech, photonics, batteries, robotics, and aerospace engineering.",
    reliability: {
      type: "editorial",
      bias: "University press-release and journal-summary aggregator; broad worldwide lab coverage across North America, Europe, and Asia.",
      quality: "high",
      notes: "Surfaces pre-commercial lab prototypes and materials breakthroughs years before mainstream VC press.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (phys.org/rss-feed/)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  {
    id: "fast-company",
    coverage: ["Startups & Funding", "Consumer Tech", "Artificial Intelligence", "Climate Tech"],
    description:
      "Fast Company — applied business innovation, industrial product design, creator/workplace shifts, and breakout consumer/enterprise brands.",
    reliability: {
      type: "editorial",
      bias: "Design-led business and innovation focus; bridges technical shifts with real-world product adoption.",
      quality: "medium",
      notes: "Strong ideation fuel for product positioning, design wedges, and non-obvious industry workflows.",
    },
    cadence: "hourly",
    access: {
      method: "RSS 2.0 feed (fastcompany.com/latest/rss)",
      auth: "None (public)",
      rateLimit: "None documented",
      failureMode: "Feed unavailable — gracefully skipped.",
    },
  },
  // US & International Government, Central Banks & Multilateral Agencies
  {
    id: "federal-register",
    coverage: ["Money Flows & Capital", "Data & Analytics", "Demographics & Immigration", "Cybersecurity"],
    description:
      "US Federal Register — primary daily journal of significant US executive orders, federal rules, tariffs, visa policy, and agency mandates.",
    reliability: { type: "editorial", bias: "Official US Government Printing Office record.", quality: "high", notes: "Zero-key public JSON API for EO 12866 significant rulemakings." },
    cadence: "daily",
    access: { method: "Federal Register JSON API (federalregister.gov/api/v1/documents.json)", auth: "None (public)", rateLimit: "Polite polling", failureMode: "API unavailable — skipped." },
  },
  {
    id: "sec-press",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Startups & Funding"],
    description:
      "US Securities and Exchange Commission — primary market regulation, public company enforcement, ETF approvals, and capital-markets press releases.",
    reliability: { type: "editorial", bias: "Official US financial markets regulator.", quality: "high", notes: "Primary catalyst source for stocks, ETFs, and crypto market structure." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (sec.gov/news/pressreleases.rss)", auth: "None (descriptive User-Agent)", rateLimit: "Polite polling", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "fed-press",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Commodities & Macro"],
    description:
      "Board of Governors of the Federal Reserve System — FOMC interest rate decisions, bank stress tests, liquidity facilities, and macro press releases.",
    reliability: { type: "editorial", bias: "Official US central bank.", quality: "high", notes: "Drives global cost of capital, Treasury yields, FX, and equity valuations." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (federalreserve.gov/feeds/press_all.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "fda-press",
    coverage: ["Biotech & Health", "Data & Analytics"],
    description:
      "US Food and Drug Administration — primary drug approvals, medical device clearances, clinical guidance, and public health alerts.",
    reliability: { type: "editorial", bias: "Official US federal health regulator.", quality: "high", notes: "High-conviction catalysts for biotech, healthcare, and diagnostics." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (fda.gov press-releases/rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "nist-news",
    coverage: ["Research", "Cybersecurity", "Artificial Intelligence", "Quantum Computing", "Hardware & Chips"],
    description:
      "National Institute of Standards and Technology — US federal AI safety frameworks, CHIPS Act metrology, post-quantum cryptography, and cyber standards.",
    reliability: { type: "editorial", bias: "US Department of Commerce scientific agency.", quality: "high", notes: "Sets enterprise compliance baselines years ahead of commercial adoption." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (nist.gov/news-events/news/rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "nsf-news",
    coverage: ["Research", "Artificial Intelligence", "Quantum Computing", "Climate Tech", "Space Tech"],
    description:
      "US National Science Foundation — federal R&D grants, national AI research institutes, semiconductor fellowships, and university breakthroughs.",
    reliability: { type: "editorial", bias: "Official US basic science funding agency.", quality: "high", notes: "Early leading indicator of where public R&D dollars flow." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (new.nsf.gov/rss/rss_www_news.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "energy-gov",
    coverage: ["Climate Tech", "Commodities & Macro", "Money Flows & Capital"],
    description:
      "US Department of Energy — grid modernization, nuclear energy, clean manufacturing loans, ARPA-E awards, and critical-mineral supply chains.",
    reliability: { type: "editorial", bias: "Official US federal energy department.", quality: "high", notes: "Tracks multi-billion-dollar energy infrastructure and industrial grants." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (energy.gov/rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "gao-reports",
    coverage: ["Data & Analytics", "Money Flows & Capital", "Cybersecurity"],
    description:
      "US Government Accountability Office — nonpartisan empirical audits of federal spending, defense procurement, immigration backlogs, and public programs.",
    reliability: { type: "editorial", bias: "Independent congressional audit watchdog.", quality: "high", notes: "Packed with concrete budget figures, operational gaps, and vendor opportunities." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (gao.gov/rss/reports.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "uk-gov",
    coverage: ["Money Flows & Capital", "Demographics & Immigration", "Startups & Funding"],
    description:
      "UK GOV.UK Official News & Communications — ministerial announcements from HM Treasury, DSIT, Home Office visas, CMA, and UK trade agencies.",
    reliability: { type: "editorial", bias: "Official UK Government publishing platform.", quality: "high", notes: "Clean public Atom feed spanning UK regulation, AI policy, and skilled migration." },
    cadence: "hourly",
    access: { method: "Atom feed (gov.uk/search/news-and-communications.atom)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "ecb-press",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Commodities & Macro"],
    description:
      "European Central Bank — Eurozone monetary policy, interest rates, digital euro progress, and European banking stability releases.",
    reliability: { type: "editorial", bias: "Official Eurozone central bank.", quality: "high", notes: "Essential anchor for European money flows, EUR FX, and credit conditions." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (ecb.europa.eu/rss/press.html)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "eu-parliament",
    coverage: ["Money Flows & Capital", "Demographics & Immigration", "Cybersecurity", "Climate Tech"],
    description:
      "European Parliament Top Stories — legislative votes on AI, digital markets, border & migration pacts, industrial policy, and trade.",
    reliability: { type: "editorial", bias: "Official EU legislative newsroom.", quality: "high", notes: "Tracks binding Brussels rules that reshape global product compliance." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (europarl.europa.eu/rss/doc/top-stories/en.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "un-news",
    coverage: ["Demographics & Immigration", "Climate Tech", "Commodities & Macro"],
    description:
      "United Nations News — global migration, human population trends, multilateral treaties, food security, and geopolitical developments.",
    reliability: { type: "editorial", bias: "Official UN global news service.", quality: "high", notes: "Broad international coverage across Africa, Asia, LatAm, MENA, and Europe." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (news.un.org/feed/subscribe/en/news/all/rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "worldbank-news",
    coverage: ["Money Flows & Capital", "Data & Analytics", "Demographics & Immigration", "Jobs & Labor"],
    description:
      "World Bank Global Data & News — emerging-market economic updates, infrastructure financing, job creation, migration policy, and trade analytics.",
    reliability: { type: "editorial", bias: "Multilateral development economics institution.", quality: "high", notes: "Zero-key public JSON API covering global growth and capital allocation." },
    cadence: "daily",
    access: { method: "World Bank v2 JSON API (search.worldbank.org/api/v2/news)", auth: "None (public)", rateLimit: "Polite polling", failureMode: "API unavailable — skipped." },
  },
  // Stocks, Financial Hub, Crypto & Commodities
  {
    id: "cnbc-finance",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Commodities & Macro"],
    description:
      "CNBC Markets & Finance — Wall Street equities, institutional fund flows, quarterly earnings, bond yields, and macro catalysts.",
    reliability: { type: "editorial", bias: "US financial television and digital markets desk.", quality: "high", notes: "Fast breaking coverage of equity moves, ETF flows, and corporate guidance." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (search.cnbc.com finance feed)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "marketwatch",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Commodities & Macro"],
    description:
      "MarketWatch — US and global stock indices, Treasury bond yields, corporate earnings, retirement & personal capital trends.",
    reliability: { type: "editorial", bias: "Dow Jones consumer & institutional market wire.", quality: "high", notes: "Concise market headlines tied to concrete price and yield movements." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (feeds.content.dowjones.io/public/rss/mw_topstories)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "seeking-alpha",
    coverage: ["Stocks & Equities", "Money Flows & Capital"],
    description:
      "Seeking Alpha Market Currents — rapid ticker-level stock alerts, M&A bids, guidance revisions, and sector money-flow catalysts.",
    reliability: { type: "editorial", bias: "Active equity investor newsflash wire.", quality: "medium", notes: "High frequency quantitative updates on earnings, buybacks, and valuations." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (seekingalpha.com/market_currents.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "coindesk",
    coverage: ["Web3 & Crypto", "Money Flows & Capital", "Stocks & Equities"],
    description:
      "CoinDesk — institutional digital assets, spot crypto ETF inflows/outflows, stablecoin settlement, and global crypto policy.",
    reliability: { type: "editorial", bias: "Digital-asset financial newsroom.", quality: "high", notes: "Tracks institutional crypto liquidity, Bitcoin/Ethereum flows, and regulation." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (coindesk.com/arc/outboundfeeds/rss/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "cointelegraph",
    coverage: ["Web3 & Crypto", "Money Flows & Capital"],
    description:
      "Cointelegraph — global cryptocurrency markets, Layer-1/Layer-2 ecosystems, stablecoins, exchange flows, and Web3 adoption.",
    reliability: { type: "editorial", bias: "Broad crypto-native digital outlet.", quality: "medium", notes: "Broad international crypto newsflow with feed imagery." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (cointelegraph.com/rss)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "decrypt",
    coverage: ["Web3 & Crypto", "Artificial Intelligence", "Money Flows & Capital"],
    description:
      "Decrypt — crypto infrastructure, AI × Web3 convergence, DeFi protocols, digital culture, and token economics.",
    reliability: { type: "editorial", bias: "Accessible Web3 and emerging-tech desk.", quality: "medium", notes: "Strong coverage of AI agents on-chain, consumer crypto, and regulatory rulings." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (decrypt.co/feed)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "investing-comm",
    coverage: ["Commodities & Macro", "Money Flows & Capital"],
    description:
      "Investing.com Commodities & Futures — live price drivers for gold, silver, crude oil, natural gas, copper, and agricultural futures.",
    reliability: { type: "editorial", bias: "Global multi-asset futures and commodities wire.", quality: "high", notes: "Surfaces physical commodity price breakouts and supply squeezes." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (investing.com/rss/news_11.rss)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "oilprice",
    coverage: ["Commodities & Macro", "Climate Tech", "Money Flows & Capital"],
    description:
      "OilPrice.com — crude oil, OPEC+, LNG trade, uranium, lithium, copper, and global energy geopolitics.",
    reliability: { type: "editorial", bias: "Energy & commodities specialist outlet.", quality: "high", notes: "Connects physical energy supply and critical-mineral markets to macro trends." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (oilprice.com/rss/main)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "eia-energy",
    coverage: ["Commodities & Macro", "Data & Analytics", "Climate Tech"],
    description:
      "US Energy Information Administration (Today in Energy) — official federal charts and data analytics on oil, gas, power grids, and renewables.",
    reliability: { type: "editorial", bias: "Independent US federal energy statistics agency.", quality: "high", notes: "Pure empirical energy and commodity datasets backed by official government surveys." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (eia.gov/rss/todayinenergy.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  // Data Analytics, Demographics, Immigration, Jobs, Business Opportunities & Motivation
  {
    id: "pew-research",
    coverage: ["Data & Analytics", "Demographics & Immigration", "Jobs & Labor"],
    description:
      "Pew Research Center — nonpartisan empirical surveys and data analytics on demographics, immigration, AI adoption, workforce shifts, and public opinion.",
    reliability: { type: "editorial", bias: "Nonpartisan fact tank using rigorous statistical sampling.", quality: "high", notes: "Gold-standard percentage & cohort data for human dynamics and trend stories." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (pewresearch.org/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "ourworldindata",
    coverage: ["Data & Analytics", "Demographics & Immigration", "Climate Tech", "Biotech & Health"],
    description:
      "Our World in Data — Oxford-affiliated empirical research charting global human population, fertility, migration, poverty, energy, and health.",
    reliability: { type: "editorial", bias: "Open-access empirical research publication.", quality: "high", notes: "Long-horizon statistical narratives ideal for data analytics and deep-dive creator content." },
    cadence: "weekly",
    access: { method: "Atom feed (ourworldindata.org/atom.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "census-gov",
    coverage: ["Data & Analytics", "Demographics & Immigration", "Money Flows & Capital"],
    description:
      "US Census Bureau Economic & Population Indicators — official releases on business formations, housing starts, retail sales, trade, and demographics.",
    reliability: { type: "editorial", bias: "Official US federal statistical agency.", quality: "high", notes: "Hard monthly economic and population indicators straight from the Census Bureau." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (census.gov/economic-indicators/indicator.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "bls-latest",
    coverage: ["Jobs & Labor", "Data & Analytics", "Commodities & Macro"],
    description:
      "US Bureau of Labor Statistics — official payrolls, job openings (JOLTS), CPI inflation, wage growth, and occupational labor dynamics.",
    reliability: { type: "editorial", bias: "Official US Department of Labor statistics agency.", quality: "high", notes: "Authoritative labor-market and wage analytics moving both careers and markets." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (bls.gov/feed/bls_latest.rss)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "fred-blog",
    coverage: ["Data & Analytics", "Stocks & Equities", "Jobs & Labor", "Money Flows & Capital"],
    description:
      "Federal Reserve Bank of St. Louis FRED Blog — visual economic data analytics unpacking labor, inflation, debt, demographics, and money supply.",
    reliability: { type: "editorial", bias: "Regional Federal Reserve research desk.", quality: "high", notes: "Every post anchors directly in reproducible FRED macroeconomic time-series data." },
    cadence: "weekly",
    access: { method: "RSS 2.0 feed (fredblog.stlouisfed.org/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "canada-ircc",
    coverage: ["Demographics & Immigration", "Jobs & Labor"],
    description:
      "Immigration, Refugees and Citizenship Canada (IRCC) — official announcements on Express Entry, skilled worker pathways, work permits, and global talent mobility.",
    reliability: { type: "editorial", bias: "Official Government of Canada immigration ministry.", quality: "high", notes: "High-value primary source for skilled immigration, work visas, and talent flows." },
    cadence: "daily",
    access: { method: "Canada Open Government Atom feed (api.io.canada.ca IRCC)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "prb-pop",
    coverage: ["Demographics & Immigration", "Data & Analytics", "Biotech & Health"],
    description:
      "Population Reference Bureau (PRB) — empirical global demographics, aging societies, fertility rates, urbanization, and human population dynamics.",
    reliability: { type: "editorial", bias: "Nonprofit demographic research institute.", quality: "high", notes: "Explains structural population tides shaping labor, real estate, and consumer markets." },
    cadence: "weekly",
    access: { method: "RSS 2.0 feed (prb.org/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "hn-jobs",
    coverage: ["Jobs & Labor", "Startups & Funding", "Developer Tools"],
    description:
      "YC & Startup Job Opportunities (HN Jobs) — live engineering, AI, product, and operations hiring signals directly from Y Combinator startups.",
    reliability: { type: "community-curated", bias: "Direct Y Combinator company job postings.", quality: "high", notes: "Reveals both active job opportunities and which technical roles funded startups prioritize." },
    cadence: "hourly",
    access: { method: "Algolia HN Jobs JSON API (hn.algolia.com/api/v1/search_by_date?tags=job)", auth: "None (public)", rateLimit: "Polite polling", failureMode: "API unavailable — skipped." },
  },
  {
    id: "sba-fedreg",
    coverage: ["Money Flows & Capital", "Startups & Funding", "Jobs & Labor"],
    description:
      "US Small Business Administration (Federal Register) — official SBA lending updates, federal contracting set-asides, disaster grants, and SMB opportunities.",
    reliability: { type: "editorial", bias: "Official US Small Business Administration filings.", quality: "high", notes: "Direct primary source for small-business financing rules and procurement wedges." },
    cadence: "daily",
    access: { method: "Federal Register JSON API (small-business-administration)", auth: "None (public)", rateLimit: "Polite polling", failureMode: "API unavailable — skipped." },
  },
  {
    id: "entrepreneur",
    coverage: ["Startups & Funding", "Motivation & Leadership", "Money Flows & Capital"],
    description:
      "Entrepreneur — small business opportunities, franchise growth, solopreneur monetization, sales strategy, and founder playbooks.",
    reliability: { type: "editorial", bias: "Small-business and commercial builder magazine.", quality: "medium", notes: "Expands opportunity ideation beyond Silicon Valley VC into practical SMB businesses." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (entrepreneur.com/latest.rss)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "psyche-aeon",
    coverage: ["Motivation & Leadership", "Demographics & Immigration", "Research"],
    description:
      "Psyche (by Aeon) — evidence-backed essays on motivation, mental resilience, human dynamics, focus, purpose, and behavioral psychology.",
    reliability: { type: "editorial", bias: "Psychologist- and researcher-authored human-dynamics journal.", quality: "high", notes: "Substantive motivation and human-behavior insight free from empty cliches." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (psyche.co/feed.rss)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  // Religions, Religious Events & Interfaith Traditions
  {
    id: "religion-news",
    coverage: ["Religion & Faith Events", "Demographics & Immigration"],
    description:
      "Religion News Service (RNS) — independent, nonsectarian journalism covering Christianity, Islam, Judaism, Hinduism, Buddhism, Sikhism, interfaith initiatives, and major religious events worldwide.",
    reliability: { type: "editorial", bias: "Independent nonsectarian wire newsroom covering all major world faith traditions.", quality: "high", notes: "Broad global coverage of holidays, pilgrimages, faith-based philanthropy, and civic culture." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (religionnews.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "pew-religion",
    coverage: ["Religion & Faith Events", "Data & Analytics", "Demographics & Immigration"],
    description:
      "Pew Research Center (Religion & Public Life) — empirical global surveys and demographic studies on world religions, observance, holidays, and cultural shifts.",
    reliability: { type: "peer-reviewed", bias: "Nonpartisan empirical demographic research.", quality: "high", notes: "Provides hard statistical data on faith populations and generational shifts." },
    cadence: "weekly",
    access: { method: "RSS 2.0 feed (pewresearch.org/topic/religion/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "vatican-news",
    coverage: ["Religion & Faith Events", "Demographics & Immigration"],
    description:
      "Vatican News (English) — official global dispatches on major Catholic & interfaith gatherings, humanitarian initiatives, ethics, and global pastoral events.",
    reliability: { type: "editorial", bias: "Official Holy See global newsroom.", quality: "high", notes: "Covers major worldwide religious calendars, interfaith diplomacy, and humanitarian aid." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (vaticannews.va/en.rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "conv-religion",
    coverage: ["Religion & Faith Events", "Research"],
    description:
      "The Conversation (Religion & Ethics) — scholar-written global explainers unpacking religious holidays, history, ethics, pilgrimages, and multi-faith traditions.",
    reliability: { type: "peer-reviewed", bias: "University-scholar editorial network.", quality: "high", notes: "Deep historical and sociological context across global religions." },
    cadence: "daily",
    access: { method: "Atom feed (theconversation.com/global/topics/religion-412/articles.atom)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  // Stars, Galaxies, Cosmos & Scientific Discoveries
  {
    id: "nasa-universe",
    coverage: ["Stars, Galaxies & Cosmos", "Space Tech", "Research"],
    description:
      "NASA Universe — official James Webb, Hubble, and astrophysics releases covering stars, galaxies, black holes, exoplanets, and deep-cosmos discoveries.",
    reliability: { type: "peer-reviewed", bias: "Official US space agency astrophysics newsroom.", quality: "high", notes: "Primary source for cosmic breakthroughs and open astronomical datasets." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (nasa.gov/universe/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "nasa-breaking",
    coverage: ["Stars, Galaxies & Cosmos", "Space Tech", "Research"],
    description:
      "NASA Breaking News Releases — planetary science, lunar/Mars missions, Earth observation discoveries, and space technology breakthroughs.",
    reliability: { type: "peer-reviewed", bias: "Official NASA headquarters press office.", quality: "high", notes: "Includes verified mission photography and primary research milestones." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (nasa.gov/news-release/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "universe-today",
    coverage: ["Stars, Galaxies & Cosmos", "Space Tech", "Research"],
    description:
      "Universe Today — daily astrophysics and astronomy reporting on star formation, distant galaxies, exoplanet atmospheres, and next-gen observatories.",
    reliability: { type: "editorial", bias: "Science-focused astronomy publication translating arXiv astro-ph papers.", quality: "high", notes: "Bridges raw astrophysics preprints into clear, creator-ready narratives." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (universetoday.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "earthsky",
    coverage: ["Stars, Galaxies & Cosmos", "Climate Tech", "Research"],
    description:
      "EarthSky — astronomical calendars, visible stars, galaxies, eclipses, meteor showers, solar storms, and Earth-science discoveries.",
    reliability: { type: "editorial", bias: "Scientist-edited astronomy and Earth-science outlet.", quality: "high", notes: "High public curiosity and evergreen sky-event discovery hooks." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (earthsky.org/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "sciencedaily-sp",
    coverage: ["Stars, Galaxies & Cosmos", "Quantum Computing", "Research"],
    description:
      "ScienceDaily (Space & Time) — university observatory breakthroughs across dark matter, galaxies, neutron stars, cosmology, and fundamental physics.",
    reliability: { type: "peer-reviewed", bias: "University research wire summarizing peer-reviewed astrophysics journals.", quality: "high", notes: "Consistent, lightweight stream of newly published cosmic discoveries." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (sciencedaily.com/rss/space_time.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "sciencedaily-top",
    coverage: ["Stars, Galaxies & Cosmos", "Research", "Biotech & Health", "Climate Tech"],
    description:
      "ScienceDaily (Top Science Discoveries) — cross-disciplinary breakthroughs in archaeology, oceanography, paleontology, materials, and human biology.",
    reliability: { type: "peer-reviewed", bias: "University and journal discovery wire.", quality: "high", notes: "Broadens discovery coverage beyond tech into natural science and human history." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (sciencedaily.com/rss/top/science.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "smithsonian-sci",
    coverage: ["Stars, Galaxies & Cosmos", "Research"],
    description:
      "Smithsonian Magazine (Science & Nature) — landmark discoveries in archaeology, wildlife, space, ancient civilizations, and environmental science.",
    reliability: { type: "editorial", bias: "Smithsonian Institution science and history magazine.", quality: "high", notes: "Rich storytelling and human-discovery inspiration across fields." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (smithsonianmag.com/rss/science-nature/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  // Cybercrime, Frauds, Scams & User/Consumer Safety
  {
    id: "ftc-scams",
    coverage: ["Cybercrime, Fraud & Safety", "Data & Analytics"],
    description:
      "US FTC Consumer Scam & Fraud Alerts — official federal warnings on impersonation scams, voice cloning, payment fraud, job scams, and identity theft.",
    reliability: { type: "editorial", bias: "Official US consumer protection agency.", quality: "high", notes: "Direct primary source for everyday consumer safety and anti-fraud product ideas." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (consumer.ftc.gov/blog/gd-rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "doj-press",
    coverage: ["Cybercrime, Fraud & Safety", "Cybersecurity", "Money Flows & Capital"],
    description:
      "US Department of Justice Press Releases — federal cybercrime indictments, ransomware takedowns, healthcare/insurance fraud rings, and financial scam prosecutions.",
    reliability: { type: "editorial", bias: "Official US Department of Justice.", quality: "high", notes: "Reveals exact fraud mechanics, stolen amounts, and enforcement priorities." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (justice.gov/news/rss?type[0]=press_release)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "dark-reading",
    coverage: ["Cybersecurity", "Cybercrime, Fraud & Safety"],
    description:
      "Dark Reading — enterprise cybercrime investigations, identity attacks, fraud operations, and security leadership intelligence.",
    reliability: { type: "editorial", bias: "Enterprise cybersecurity trade newsroom.", quality: "high", notes: "Strong coverage of organized cybercrime economics and identity defense." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (darkreading.com/rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "malwarebytes",
    coverage: ["Cybercrime, Fraud & Safety", "Cybersecurity"],
    description:
      "Malwarebytes Threat & Scam Labs — hands-on consumer safety, phishing campaigns, mobile scams, browser threats, and personal digital privacy guides.",
    reliability: { type: "editorial", bias: "Security research labs focused on everyday user and SMB safety.", quality: "high", notes: "Translates live scam infrastructure into practical safety warnings." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (malwarebytes.com/blog/feed/index.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "cpsc-recalls",
    coverage: ["Cybercrime, Fraud & Safety", "Supply Chain & Industries"],
    description:
      "US Consumer Product Safety Commission (CPSC) Recalls — official hazardous product recalls, lithium-battery fire alerts, child safety, and household hazard notices.",
    reliability: { type: "editorial", bias: "Official US consumer product safety regulator.", quality: "high", notes: "Direct safety telemetry touching retail, insurance liability, and family protection." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (cpsc.gov/Newsroom/CPSC-RSS-Feed/Recalls-RSS)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  // Insurance, Risk & Real-World Industries
  {
    id: "insurance-jrnl",
    coverage: ["Insurance & Risk", "Money Flows & Capital"],
    description:
      "Insurance Journal — property & casualty underwriting, cyber insurance, auto/home rate shifts, claims fraud, and climate risk across the insurance industry.",
    reliability: { type: "editorial", bias: "Primary US P&C insurance trade newsroom.", quality: "high", notes: "Shows where risk is repricing first across homes, autos, businesses, and cyber." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (insurancejournal.com/rss/news/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "artemis-ins",
    coverage: ["Insurance & Risk", "Money Flows & Capital", "Climate Tech"],
    description:
      "Artemis — global catastrophe bonds, reinsurance capital flows, parametric insurance, and climate/cyber insurance-linked securities.",
    reliability: { type: "editorial", bias: "Institutional reinsurance and risk-transfer specialist.", quality: "high", notes: "Tracks institutional risk capital pricing catastrophes and cyber tail risk." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (artemis.bm/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "supplychain-dive",
    coverage: ["Supply Chain & Industries", "Commodities & Macro"],
    description:
      "Supply Chain Dive — ocean freight, warehousing, customs tariffs, cold-chain logistics, and global procurement operations.",
    reliability: { type: "editorial", bias: "Industry Dive B2B supply-chain trade publication.", quality: "high", notes: "Surfaces physical logistics bottlenecks and enterprise software demand." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (supplychaindive.com/feeds/news/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "mfg-dive",
    coverage: ["Supply Chain & Industries", "Robotics", "Hardware & Chips"],
    description:
      "Manufacturing Dive — factory automation, industrial reshoring, plant investments, quality control, and industrial workforce trends.",
    reliability: { type: "editorial", bias: "Industry Dive B2B manufacturing trade publication.", quality: "high", notes: "Connects physical factory capex to robotics, energy, and supply-chain opportunities." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (manufacturingdive.com/feeds/news/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "retail-dive",
    coverage: ["Supply Chain & Industries", "Money Flows & Capital"],
    description:
      "Retail Dive — omnichannel commerce, store operations, consumer spending, CPG pricing, shrinkage/fraud, and retail innovation.",
    reliability: { type: "editorial", bias: "Industry Dive retail commerce publication.", quality: "high", notes: "Strong signal for consumer behavior, retail tech, and commerce margins." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (retaildive.com/feeds/news/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "healthcare-dive",
    coverage: ["Biotech & Health", "Insurance & Risk", "Supply Chain & Industries"],
    description:
      "Healthcare Dive — hospital systems, health insurance payers, Medicare/Medicaid reimbursement, clinical AI, and healthcare operations.",
    reliability: { type: "editorial", bias: "Industry Dive healthcare business and operations publication.", quality: "high", notes: "Captures real-world hospital, payer, and health-insurance operational pain points." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (healthcaredive.com/feeds/news/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "housingwire",
    coverage: ["Supply Chain & Industries", "Insurance & Risk", "Money Flows & Capital"],
    description:
      "HousingWire — US real estate, mortgage rates, housing inventory, property insurance pressures, and PropTech workflows.",
    reliability: { type: "editorial", bias: "Housing finance and real-estate trade newsroom.", quality: "high", notes: "Connects interest rates, demographics, and home-insurance shifts directly to real estate." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (housingwire.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "abc-au",
    coverage: ["Commodities & Macro", "Money Flows & Capital", "Jobs & Labor"],
    description:
      "ABC News Australia — public broadcaster covering Oceania policy, APAC trade, critical minerals, regional security, and technology.",
    reliability: { type: "editorial", bias: "Australian public broadcaster newsroom.", quality: "high", notes: "Primary Oceania lens complementing US and European wires." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (abc.net.au/news/feed/51120/rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "rba-au",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Commodities & Macro"],
    description:
      "Reserve Bank of Australia — official central bank cash-rate decisions, monetary policy statements, and financial stability releases.",
    reliability: { type: "editorial", bias: "Official Australian central bank communications.", quality: "high", notes: "Direct APAC rate-cycle and FX driver." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (rba.gov.au/rss/rss-cb-media-releases.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "disrupt-africa",
    coverage: ["Startups & Funding", "Money Flows & Capital", "Web3 & Crypto"],
    description:
      "Disrupt Africa — African startup funding rounds, fintech expansion, logistics ventures, and regional tech ecosystems.",
    reliability: { type: "editorial", bias: "Pan-African venture and startup newsroom.", quality: "high", notes: "High-signal emerging-market founder & fintech intelligence." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (disruptafrica.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "african-biz",
    coverage: ["Money Flows & Capital", "Commodities & Macro", "Supply Chain & Industries"],
    description:
      "African Business — continental macroeconomics, infrastructure finance, energy corridors, trade agreements, and enterprise growth.",
    reliability: { type: "editorial", bias: "Pan-African business and policy editorial desk.", quality: "high", notes: "Covers capital flows, infrastructure, and trade across 54 markets." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (african.business/feed)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "latamlist",
    coverage: ["Startups & Funding", "Money Flows & Capital", "Web3 & Crypto"],
    description:
      "LatamList — Latin American venture capital, fintech launches, cross-border SaaS, and founder news across Brazil, Mexico, and Andean hubs.",
    reliability: { type: "editorial", bias: "Latin America venture & startup newsroom.", quality: "high", notes: "Tracks regional deals, payments rails, and B2B launches." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (latamlist.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "mercopress",
    coverage: ["Commodities & Macro", "Supply Chain & Industries", "Demographics & Immigration"],
    description:
      "MercoPress — South Atlantic & Mercosur trade, agriculture/energy commodities, shipping corridors, and regional policy.",
    reliability: { type: "editorial", bias: "South American regional wire.", quality: "high", notes: "Strong coverage of LatAm trade blocs, commodities, and macro." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (en.mercopress.com/rss/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "thehindu-tech",
    coverage: ["Artificial Intelligence", "Developer Tools", "Consumer Tech"],
    description:
      "The Hindu Science & Technology — Indian digital public infrastructure (DPI), enterprise IT, telecom regulation, and deep-tech research.",
    reliability: { type: "editorial", bias: "Major Indian national broadsheet tech desk.", quality: "high", notes: "Tracks South Asia tech policy, AI adoption, and telecom shifts." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (thehindu.com/sci-tech/technology/feeder/default.rss)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "inc42",
    coverage: ["Startups & Funding", "Money Flows & Capital", "Artificial Intelligence"],
    description:
      "Inc42 — India startup funding tracker, SaaS IPOs, quick-commerce, fintech regulation, and founder intelligence.",
    reliability: { type: "editorial", bias: "Indian startup and venture trade media.", quality: "high", notes: "Primary deal-flow and consumer/SaaS barometer for South Asia." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (inc42.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "rbi-press",
    coverage: ["Stocks & Equities", "Money Flows & Capital", "Cybercrime, Fraud & Safety"],
    description:
      "Reserve Bank of India — official monetary policy, UPI/payments regulations, banking supervision, and FX liquidity announcements.",
    reliability: { type: "editorial", bias: "Official Indian central bank press releases.", quality: "high", notes: "Primary regulatory signal for India fintech, banking, and macro." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (rbi.org.in/pressreleases_rss.xml)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "cern-courier",
    coverage: ["Research", "Quantum Computing", "Hardware & Chips"],
    description:
      "CERN Courier — European particle physics, detector engineering, superconducting magnets, accelerator R&D, and open scientific computing.",
    reliability: { type: "peer-reviewed", bias: "International high-energy physics community journal.", quality: "high", notes: "Frontier physics instrumentation and computing breakthroughs." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (cerncourier.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "eso-space",
    coverage: ["Stars, Galaxies & Cosmos", "Research", "Space Tech"],
    description:
      "European Southern Observatory (ESO) — Very Large Telescope (VLT) and ELT discoveries across exoplanets, black holes, and distant galaxies.",
    reliability: { type: "peer-reviewed", bias: "Intergovernmental European astronomy observatory.", quality: "high", notes: "Primary southern-hemisphere observatory releases and datasets." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (eso.org/public/news/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "ec-press",
    coverage: ["Money Flows & Capital", "Data & Analytics", "Climate Tech"],
    description:
      "European Commission Official Presscorner — EU regulatory proposals, Horizon Europe R&D grants, digital-markets enforcement, and trade rulings.",
    reliability: { type: "editorial", bias: "Official European Union executive press service.", quality: "high", notes: "Primary EU policy, R&D funding, and antitrust enforcement wire." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (ec.europa.eu/commission/presscorner/api/rss?language=en)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "statescoop",
    coverage: ["Cybersecurity", "Data & Analytics", "Artificial Intelligence"],
    description:
      "StateScoop — US state and local government IT modernization, civic cybersecurity, public-sector AI procurement, and state CIO initiatives.",
    reliability: { type: "editorial", bias: "US state & local public-sector tech trade press.", quality: "high", notes: "Direct window into state-level RFPs, GovTech budgets, and cyber defense." },
    cadence: "daily",
    access: { method: "RSS 2.0 feed (statescoop.com/feed/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
  {
    id: "routefifty",
    coverage: ["Supply Chain & Industries", "Jobs & Labor", "Data & Analytics"],
    description:
      "Route Fifty — US city, county, and state infrastructure, municipal budgets, transit, housing policy, and public-sector workforce trends.",
    reliability: { type: "editorial", bias: "US state & municipal governance newsroom.", quality: "high", notes: "Surfaces local infrastructure contracts, municipal policy, and civic bottlenecks." },
    cadence: "hourly",
    access: { method: "RSS 2.0 feed (routefifty.com/rss/all/)", auth: "None (public)", rateLimit: "None documented", failureMode: "Feed unavailable — skipped." },
  },
];

// ---- Extended topic taxonomy with sub-themes ----
// Every topic now has sub-themes for finer-grained analysis.

export interface SubTheme {
  topic: Topic;
  subThemes: string[];
  description: string;
}

export const TOPIC_TAXONOMY: SubTheme[] = [
  {
    topic: "Artificial Intelligence",
    description:
      "Machine learning, large language models, agents, and AI productization — the frontier and its commercial applications.",
    subThemes: [
      "LLMs & Foundation Models",
      "AI Agents & Tooling",
      "Computer Vision",
      "Speech & NLP",
      "AI Infrastructure (GPU/TPU)",
      "AI Safety & Alignment",
    ],
  },
  {
    topic: "Robotics",
    description:
      "Autonomous systems, manipulation, locomotion, and the hardware-software stack that makes robots work in the real world.",
    subThemes: [
      "Humanoids & Bipedal",
      "Manipulation & Grasping",
      "Drones & Autonomous Vehicles",
      "Sim-to-Real Transfer",
      "Sensors & Perception",
      "Industrial Robotics",
    ],
  },
  {
    topic: "Open Source",
    description:
      "Community-maintained projects, licenses, governance, and the picks-and-shovels of the modern software stack.",
    subThemes: [
      "Dev Frameworks & Libraries",
      "Infrastructure & Cloud-Native",
      "AI Open Weights & Models",
      "Linux & OS-Level",
      "Open Data & Datasets",
      "Maintainer Sustainability",
    ],
  },
  {
    topic: "Developer Tools",
    description:
      "IDEs, compilers, CI/CD, language servers, and everything that shortens the build-test-ship loop.",
    subThemes: [
      "IDEs & Editors",
      "Build Systems & Bundlers",
      "Testing & Observability",
      "CI/CD & Pipelines",
      "Language Servers & LSP",
      "AI-Powered DevEx",
    ],
  },
  {
    topic: "Cybersecurity",
    description:
      "Threats, vulnerabilities, breaches, defensive tooling, and the compliance landscape that shapes risk posture.",
    subThemes: [
      "Vulnerabilities & CVEs",
      "Threat Intelligence",
      "Identity & Access",
      "Cloud Security",
      "Supply-Chain Security",
      "Compliance & Privacy",
    ],
  },
  {
    topic: "Hardware & Chips",
    description:
      "Semiconductors, GPUs, silicon fabrication, and the geopolitics of the hardware supply chain.",
    subThemes: [
      "GPUs & AI Accelerators",
      "Silicon Fabrication & Foundries",
      "RISC-V & Open Hardware",
      "Edge & Embedded",
      "Supply Chain & Geopolitics",
      "Consumer Hardware",
    ],
  },
  {
    topic: "Startups & Funding",
    description:
      "Funding rounds, launches, M&A, and the venture landscape that signals where capital is flowing.",
    subThemes: [
      "Seed & Early-Stage",
      "Series A–C Growth",
      "M&A & Acqui-hires",
      "IPOs & Public Markets",
      "Venture Capital Trends",
      "YC & Accelerator Cohorts",
    ],
  },
  {
    topic: "Research",
    description:
      "Preprints, peer-reviewed publications, and breakthroughs from academia and industrial labs.",
    subThemes: [
      "AI & ML Research",
      "Robotics Research",
      "Quantum Computing",
      "Biotech & Life Sciences",
      "Materials & Energy",
      "Reproducibility & Benchmarks",
    ],
  },
  {
    topic: "Consumer Tech",
    description:
      "Gadgets, platforms, social media trends, and the behavior shifts that reshape demand.",
    subThemes: [
      "Mobile & Wearables",
      "Social Platforms",
      "Streaming & Media",
      "Gaming & Consoles",
      "Smart Home & IoT",
      "Creator Economy",
    ],
  },
  {
    topic: "Climate Tech",
    description:
      "Carbon removal, clean energy, grid technology, and the tools measuring and mitigating environmental impact.",
    subThemes: [
      "Carbon Capture & Storage",
      "Solar, Wind & Storage",
      "Grid & Smart Infrastructure",
      "Climate Measurement & MRV",
      "EVs & Transport",
      "Sustainable Materials",
    ],
  },
  {
    topic: "Biotech & Health",
    description:
      "Genomics, drug discovery, digital health, and the intersection of biology and computation.",
    subThemes: [
      "Genomics & CRISPR",
      "Drug Discovery & AI",
      "Digital Health & Wearables",
      "Diagnostics & Imaging",
      "Clinical Trials & FDA",
      "Bioinformatics & Data",
    ],
  },
  {
    topic: "Web3 & Crypto",
    description:
      "Blockchains, digital assets, DeFi, and decentralized infrastructure — the real signals beyond the speculation.",
    subThemes: [
      "Layer 1s & 2s",
      "DeFi & Protocols",
      "Stablecoins & Payments",
      "DAOs & Governance",
      "NFTs & Digital Ownership",
      "Regulatory & Compliance",
    ],
  },
  {
    topic: "Space Tech",
    description:
      "Launch vehicles, satellites, space data, and the new commercial space economy.",
    subThemes: [
      "Launch & Reusability",
      "Satellites & Earth Observation",
      "Space Data & Analytics",
      "In-Space Manufacturing",
      "Lunar & Deep Space",
      "Space Policy & Regulation",
    ],
  },
  {
    topic: "Quantum Computing",
    description:
      "Quantum hardware, algorithms, error correction, and the timeline to useful quantum advantage.",
    subThemes: [
      "Quantum Hardware (Qubits)",
      "Quantum Algorithms",
      "Error Correction",
      "Post-Quantum Cryptography",
      "Quantum Networking",
      "Commercialization Timeline",
    ],
  },
  {
    topic: "EdTech",
    description:
      "Learning platforms, AI tutoring, skills verification, and the transformation of how knowledge is delivered.",
    subThemes: [
      "AI Tutoring & Personalization",
      "Skills & Credentialing",
      "K-12 & Classroom Tech",
      "Workforce & Upskilling",
      "Open Courseware & OER",
      "Assessment & Proctoring",
    ],
  },
  {
    topic: "Stocks & Equities",
    description: "Public equities, Wall Street earnings, Treasury yields, central banks, and institutional market structure.",
    subThemes: ["Equities & Earnings", "Treasury Yields", "Central Banks", "ETF Flows", "IPOs & Buybacks"],
  },
  {
    topic: "Commodities & Macro",
    description: "Gold, oil, LNG, copper, lithium, critical minerals, inflation, and global supply corridors.",
    subThemes: ["Crude Oil & LNG", "Gold & Precious Metals", "Critical Minerals", "Freight & Trade", "Energy Data"],
  },
  {
    topic: "Money Flows & Capital",
    description: "Tracking where institutional, venture, sovereign, government-grant, and on-chain capital actually flows.",
    subThemes: ["VC & M&A Flows", "ETF & Institutional Liquidity", "Government Grants & Tariffs", "On-Chain TVL", "AI CapEx"],
  },
  {
    topic: "Data & Analytics",
    description: "Empirical datasets, Census & BLS indicators, FRED series, Pew surveys, and quantitative benchmarks.",
    subThemes: ["Macro Indicators", "Survey Data", "Federal Audits", "Quantitative Benchmarks", "Visual Telemetry"],
  },
  {
    topic: "Jobs & Labor",
    description: "Hiring surges, startup roles, BLS payrolls, wage growth, remote work, and emerging skill demand.",
    subThemes: ["Startup Hiring", "BLS & JOLTS Data", "Wage Dynamics", "Remote Roles", "Career Arbitrage"],
  },
  {
    topic: "Demographics & Immigration",
    description: "Human population shifts, aging & fertility, skilled visas, border policy, urbanization, and talent mobility.",
    subThemes: ["Skilled Visas & Talent", "Population & Fertility", "Urbanization", "Migration Policy", "Workforce Aging"],
  },
  {
    topic: "Motivation & Leadership",
    description: "Behavioral psychology, decision models, founder resilience, high-agency habits, and human dynamics.",
    subThemes: ["Mental Models", "Founder Resilience", "Behavioral Dynamics", "Leadership Craft", "Purpose & Focus"],
  },
  {
    topic: "Religion & Faith Events",
    description: "World religions, interfaith gatherings, sacred calendars, pilgrimages, and faith-community dynamics.",
    subThemes: ["Global Faith Traditions", "Holidays & Pilgrimages", "Interfaith Initiatives", "Community Stewardship", "Religious Demographics"],
  },
  {
    topic: "Stars, Galaxies & Cosmos",
    description: "James Webb & Hubble discoveries, stars, galaxies, exoplanets, night-sky events, and natural-world breakthroughs.",
    subThemes: ["Galaxies & Cosmology", "Stars & Exoplanets", "Night-Sky Events", "Space Telescopes", "Earth & History Discoveries"],
  },
  {
    topic: "Cybercrime, Fraud & Safety",
    description: "Scam rings, deepfake/voice fraud, identity theft, DOJ/FTC takedowns, and consumer product safety recalls.",
    subThemes: ["Consumer Scam Alerts", "Voice & Identity Fraud", "Cybercrime Takedowns", "Product Recalls & CPSC", "Family Online Safety"],
  },
  {
    topic: "Insurance & Risk",
    description: "P&C, cyber, health, and parametric insurance, catastrophe bonds, underwriting shifts, and claims technology.",
    subThemes: ["Cyber & Climate Underwriting", "Catastrophe Bonds", "Claims & Fraud Tech", "Health Payers", "Property Insurance"],
  },
  {
    topic: "Supply Chain & Industries",
    description: "Freight, logistics, manufacturing plants, retail operations, healthcare systems, and real estate/housing markets.",
    subThemes: ["Freight & Logistics", "Manufacturing & Reshoring", "Retail & Commerce", "Hospital Operations", "Housing & Mortgages"],
  },
];
