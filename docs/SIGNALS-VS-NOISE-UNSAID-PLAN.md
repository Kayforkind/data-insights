# Navigators Insights — "Signal, Noise & The Unsaid" (`/signals-vs-noise`) Architecture & Product Plan

> **Recorded:** 2026-12-04  
> **Status:** Planned & Ready for Operator Review (Not Yet Built)  
> **Companion Global Skill:** `C:\Users\kazim\.gemini\config\skills\negative-space-and-signal-inference\SKILL.md`  
> **Primary Repo Copy:** `D:\FreeBuff\data-insights\docs\SIGNALS-VS-NOISE-UNSAID-PLAN.md`  
> **Obsidian Vault Mirror:** `G:\My Drive\Obsidian\Obs\Gemini\Projects\data-insights\01_SIGNALS_VS_NOISE_AND_THE_UNSAID_PLAN.md`

---

## 1. Executive Thesis: Moving Beyond Summarizing What *Is* Said

Every AI news aggregator summarizes **what is explicitly said** — headlines, press releases, earnings highlights, and consensus commentary. Because every LLM can compress explicit text in seconds, summarizing stated claims is rapidly becoming a zero-margin commodity.

Real strategic advantage for founders, investors, content creators, and autonomous AI agents comes from **two harder capabilities**:
1. **Separating Structural Signal from High-Volume Noise:** Showing readers not only *what matters*, but explicitly exposing the **loudest echo-chamber noise traps** we filtered out — and *why* 15 outlets repeating the same press release changes nothing structurally.
2. **Inferring "What Is Not Said" (Negative Space & Unspoken Bridges):** Detecting missing expected indicators, silently dropped KPIs ($State_{t-1} \setminus State_t$), silent stakeholders who have skin in the game, talk-vs-capital divergences, cross-regional blind spots, and **unspoken connections** between separate industries before mainstream headlines link them.

This turns Navigators Insights from a reactive newsroom into a **forward-looking negative-space radar** powered entirely by datasets we already ingest at `$0` incremental API cost.

---

## 2. Six Proven Methods to Infer "What Is Not Said" (Applied to Our Dataset)

Our research synthesized intelligence tradecraft (Modified ACH / "Dog That Didn't Bark"), quantitative NLP finance (KPI omission & semantic diffing), and Ronald Burt's network structural-hole theory into six operational lenses codified in `negative-space-and-signal-inference`:

| # | Inference Method | Core Question Answered | Existing `data-insights` Data Store Used |
| :-: | :--- | :--- | :--- |
| **1** | **Expected-Indicator Inversion** (*"The Dog That Didn't Bark"*) | If this headline thesis were complete and healthy, what 4–5 mandatory metrics, filings, or market moves *should* have appeared — and which ones are conspicuously absent? | `stories.json` + `enrichment.dissection` + `macro-money-pulse.json` |
| **2** | **Longitudinal Semantic & KPI Diffing** ($State_{t-1} \setminus State_t$) | What commitment, number, risk phrase, or product timeline did this entity emphasize last month that quietly vanished today? | `stories.json` + monthly cold vaults (`3,375+` stories) + `revisions[]` + entity history |
| **3** | **Graph Structural Holes & Missing Bridges** (*Ronald Burt Constraint Index*) | Which two fast-moving clusters in *different* editorial desks share a hidden physical, financial, or regulatory bottleneck — yet have `~0%` direct article overlap? | `storyEdges.ts` + `edgeConfirm.ts` (`supply-chain`, `consequence`, `contradiction`, `corroboration`) across 23 editorial desks |
| **4** | **Talk-vs-Capital & Cross-Geo Asymmetry** | Where is headline volume roaring while capital/filings sit flat (**Noise**), vs. where are rates, commodities, SEC/CISA/ECB filings, or regional APAC/MENA/EU boards moving while US tech/business press stays silent (**Stealth Signal**)? | `trendpulse-current--*.json` (11 regional editions: `global`, `us`, `gb`, `eu`, `de`, `in`, `pk`, `ae`, `ng`, `br`, `au`) + `macro-money-pulse.json` + primary gov/market feeds (`SEC`, `FRED`, `Treasury`, `CISA`, `ECB`, `ArXiv`) |
| **5** | **Stakeholder Incentive & Silence Audit** | Who has direct P&L, regulatory, or customer exposure to this shock and stayed completely silent — and why (*Legal Quiet Period*, *Stealth Counter-Move/M&A*, or *Margin Vulnerability*)? | `enrichment.entities[]` + `perspectives.json` + Reddit/HN practitioner reactions vs. official corporate PR |
| **6** | **Counter-Apophenia Falsification Gate** | Is this silence actually *strategic*, or merely a *Collection Blind Spot* or *Routine Reporting Cadence* — and what observable trigger confirms or falsifies it within `30d / 90d / 180d`? | Mandatory 3-Way Null Hypothesis filter + append-only `unsaid-ledger.json` Brier calibration |

---

## 3. Exact Mapping to Existing `data-insights` Stores (`$0` New Paid APIs)

No paid APIs or external vendor contracts are needed to launch this engine. Every required input already lives in `STORE_KV` and our existing ingestion loop:

1. **Stories & Monthly Cold Vaults (`src/lib/storyArchive.ts`, `3,375+` stories):**
   - `alsoOn[]` syndication arrays measure **echo redundancy** directly (if 10 sources syndicated 1 press release without new numbers, `noiseRedundancyScore` spikes automatically).
   - `revisions[]` + entity-grouped story timelines enable **longitudinal omission diffs** ($State_{t-1} \setminus State_t$).
   - `enrichment.dissection` + `enrichment.entities` supply structured claim & actor anchors.
2. **Typed Story Graph (`src/lib/storyEdges.ts` + `src/lib/edgeConfirm.ts`):**
   - Already classifies `continuation`, `contradiction`, `context`, `consequence`, `corroboration`, `supply-chain`, `theme-sibling`, and `idea-echo`.
   - Upgrading graph analytics lets us distinguish **closed intra-desk echo cliques** (`corroboration` / `theme-sibling` only → Noise) from **cross-desk structural bridges** (`supply-chain` / `contradiction` / shared bottleneck entities with `0` co-articles → Unspoken Future Collision).
3. **11 Regional Trend Boards (`src/lib/trendPulseStore.ts` — `trendpulse-current--*.json`):**
   - Comparing top momentum keys across `us`, `gb`, `eu`, `de`, `in`, `pk`, `ae`, `ng`, `br`, `au`, and `global` deterministically surfaces **Cross-Geographic Blind Spots** (shocks surging in 2+ regional markets while US/Global mainstream feeds remain silent).
4. **Macro & Primary Feeds (`macro-money-pulse.json` + `SOURCES` in `src/lib/types.ts`):**
   - Separating `primary` source classes (`SEC`, `FRED`, `Treasury`, `CISA`, `ECB`, `ArXiv`, `GitHub`) from `commentary/syndicated` feeds enables deterministic **Talk-vs-Capital Divergence** scoring.
5. **Perspectives & Practitioner Ground Truth (`perspectives.json` + Reddit/HN):**
   - Contrasts official executive/agency framing against practitioner skepticism and operator reports on the ground.
6. **Idea Vault (`src/lib/ideaStore.ts`, `2,111+` blueprints):**
   - Any high-confidence **Structural Hole Bridge** (`bridgeScore >= 75`) can automatically seed **"Negative-Space Arbitrage Ideas"** targeting the unspoken bottleneck before competition arrives.

---

## 4. Engine Architecture: `src/lib/negativeSpace.ts` + KV Snapshot

To keep Cloudflare Workers CPU lean (well within our `\$5.00/mo` Paid Workers ceiling) and inference cost at `\$0.00/mo`, the engine runs as a **2-stage hybrid pipeline** persisted to a single precomputed KV snapshot (`signals-vs-noise.json`, updated every 60–120 minutes during scheduled background runs):

### Stage A — Deterministic `$0` Graph, Diff & Purity Pass (Pure TypeScript, `< 40ms`)
Runs locally in-worker with zero LLM tokens:
1. **Cluster & Signal-vs-Noise Scoring (`0–100`):**
   - Computes `signalPurityScore` (base `35`: `+22` primary artifact/filing/price, `+18` irreversible CapEx/law/physics/protocol shift, `+15` cross-desk bridge, `+12` contradiction/omission diff, `+10` multi-geo corroboration; `-20` heavy `alsoOn[]` PR syndication echo, `-15` unbacked hype/rumor, `-12` zero-capital outrage).
   - Computes `noiseRedundancyScore` using Syndication Ratio ($R_{\text{syn}}$), Intra-Desk Closure ($D_{\text{intra}}$), and Primary Artifact Deficit ($P_{\text{def}}$).
   - Computes live **Global Signal-to-Noise Ratio** (e.g., *"Today's Wire: 21% Structural Signal · 79% Echo Noise"*).
2. **Cross-Desk Structural Hole Scanner:**
   - Groups active 7-day stories by editorial desk (`23` desks) and topic clusters.
   - Scores pairs `(Cluster A, Cluster B)` across *different* desks by shared latent mediators (entities, commodities, regulators, infrastructure dependencies) multiplied by `(1 - directCoMentionOverlap)` and momentum geometric mean (`bridgeScore 0–100`).
3. **Geographic & Source-Class Blind-Spot Detector:**
   - Cross-tabs all 11 `trendpulse-current--*.json` boards to list shocks surging in `>= 2` regional editions with `0` coverage in US/Global mainstream feeds.
   - Cross-tabs primary gov/market/R&D filings with low headline pickup vs. high-pickup narratives with `0` primary filings.
4. **Longitudinal Entity Timeline Diff Prep:**
   - For the top 15 recurring entities of the last 7 days, pulls their prior 30-day archive topics/dissections so Stage B can run exact $State_{t-1} \setminus State_t$ omission comparisons.

### Stage B — Targeted Free-LLM Negative-Space Inference Pass (Top 8 Candidates Only)
Calls our existing `$0` Oracle `freellmapi.trueleast.com` / free provider waterfall **only on the Top 8 high-leverage candidates** produced by Stage A (capped tokens, strict JSON schema matching `SignalVsNoiseReport`):
1. Runs **Expected-Indicator Inversion** (comparing each story cluster against its domain checklist in `TRADECRAFT_AND_SCORING_MATRICES.md`).
2. Runs **Stakeholder Silence Audit** (identifying exposed silent actors and classifying the reason).
3. Articulates the **Unspoken Bridge Collision Thesis (`30d / 90d / 180d`)** and startup/investor opportunity wedge for the top Structural Holes.
4. Enforces the **Counter-Apophenia 3-Way Null Hypothesis Check** (`Collection Blind Spot` vs. `Reporting Cadence` vs. `Strategic Silence`) and attaches a concrete **`Confirming Trigger`** and **`Falsifier Trigger`** to every single card.

---

## 5. Proposed Dedicated Room UI: `/signals-vs-noise` ("Signal, Noise & The Unsaid")

Built in the same broadsheet editorial aesthetic as Navigators Insights (`navy-deep` hero, `gold` signal accents, crisp tabular metrics, zero clutter):

### Hero Strip — Live Signal-to-Noise Observatory
- **Global Signal-to-Noise Ratio Gauge:** Visual split bar showing the live 24h/7d wire breakdown (e.g., `19% Structural Signal` vs. `81% Echo Noise Filtered`).
- **Interactive Controls:** Desk filter (`All Desks`, `AI`, `Markets`, `Policy`, `Cyber`, `Supply Chain`, `Industries`, etc.) + Horizon selector (`24h Pulse` / `7d Structural` / `30–180d Trajectory`).

### Zone 1 — The Split Ledger: `True Structural Signals` vs. `High-Volume Noise We Filtered Out`
- **Left Column — High-Purity Structural Signals (`>= 75/100`):**
  - Displays Signal Purity badge, primary source artifact pill (`SEC`, `FRED`, `CISA`, `ArXiv`, live market move), **Why It Is Irreversible**, **30/90-Day Impact**, and deep links into `/story/[id]`.
- **Right Column — Loudest Noise Traps Filtered Out (`Noise >= 70/100`):**
  - Displays outlet repetition count (e.g., *"14 outlets repeated this PR wire"*), **Why It Changes Nothing Structurally**, and **"What Quieter Signal It Masks"** — teaching readers *how* to ignore noise.

### Zone 2 — "What Is Not Said" (Negative-Space & Strategic Silence Dossiers)
- Structured side-by-side cards:
  - **What Was Announced** (quoted framing + source link)
  - **What Is Conspicuously Missing / Silent** (missing indicator, dropped prior KPI, or silent exposed stakeholder)
  - **Implied Future Direction (`30d / 90d / 180d`)**
  - **Null-Hypothesis Badge** (`Strategic Silence` / `Structural Gap` — never hides collection blind spots) + **Watch / Falsifier Trigger** box.

### Zone 3 — Unspoken Connections & Structural Holes Explorer
- Interactive visual bridge cards linking disconnected editorial desks:
  - `[Desk A Cluster] ──(Unspoken Bottleneck / Shared Constraint)──▶ [Desk B Cluster]`
  - Displays `Bridge Score`, `Direct Media Overlap %` (e.g., `3%` — proving the gap is still unpriced), linked source stories from both sides, **Future Collision Thesis**, and **Founder / Investor Wedge** (linking into `/ideas` when relevant).

### Zone 4 — Talk vs. Capital & Regional Blind-Spot Matrix
- **Talk vs. Money Divergence Table:** Contrasts media mention z-score ($z_{\text{talk}}$) against live `macro-money-pulse.json` & primary filing movement ($z_{\text{capital}}$), highlighting **`Overhyped Noise`** vs. **`Stealth Capital Signal`**.
- **11-Region Blind-Spot Strip:** Highlights stories moving hard in `APAC / MENA / EU / LATAM` regional boards (`trendpulse-current--*.json`) that US/Global mainstream press has not yet picked up.

### Machine & AI Agent Surface
- **`GET /api/signals-vs-noise`:** Public read-only JSON endpoint (cached `s-maxage=300`) serving the `SignalVsNoiseReport` snapshot.
- **`llms.txt` & `llms-full.txt` integration:** Adds top 5 Structural Signals + top 3 Negative-Space Inferences to `llms-full.txt` so AI search engines cite Navigators Insights as the canonical signal-vs-noise authority.
- **MCP Tool (`scripts/mcp-server.mjs`):** Adds `get_signals_vs_noise` so external AI agents can query filtered signals, ignored noise traps, and unspoken bridges directly.

---

## 6. Phased Rollout & Self-Learning Calibration Loop

### Phase 1 — Engine + Private Operator Preview (`/admin/signals-vs-noise`)
- Build `src/lib/negativeSpace.ts` (Stage A deterministic scorer + Stage B Oracle FreeLLMAPI negative-space pass) + unit test suite `src/lib/negativeSpace.test.ts`.
- Wire cron refresh into `src/lib/scheduler.ts` storing `signals-vs-noise.json` in `STORE_KV`.
- Launch private preview at `/admin/signals-vs-noise` so Salar can audit signal purity scores, noise traps, and unsaid inferences against real live stories before exposing publicly.

### Phase 2 — Public `/signals-vs-noise` Room, API & Agent Discovery
- Ship public `/signals-vs-noise` broadsheet room with structured JSON-LD (`CollectionPage` + `BreadcrumbList`), add to `SiteNav`, `MobileTabBar`, `SiteFooter`, `sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`, `/api/capabilities`, and `scripts/mcp-server.mjs`.
- Cross-link badges onto individual `/story/[id]` pages (e.g., `Signal Purity 88/100` or `Part of Structural Bridge →`).

### Phase 3 — Continuous Learning & Brier Calibration Ledger (`unsaid-ledger.json`)
- Every time the engine logs a `30d / 90d / 180d` unspoken inference or structural-hole collision, append it to `unsaid-ledger.json` with its `confirmingTrigger`, `falsifierTrigger`, and `predictedProb`.
- A weekly evaluator checks newly arrived archive stories against open triggers and scores resolved predictions as **`CONFIRMED`**, **`FALSIFIED`**, or **`INCONCLUSIVE`**.
- Displays a live **Track Record & Calibration Scoreboard** (rolling hit rate + Brier score per lens) on `/signals-vs-noise` and dynamically tunes lens weights so the system genuinely gets sharper every month — creating a verifiable moat no generic AI summarizer can copy.

---

## 7. Open Decisions for Salar Before Phase 1 Build
1. **Admin Preview First?** Recommend shipping Phase 1 inside `/admin/signals-vs-noise` first (same pattern as `/admin/kits`) so you can inspect live output on our actual 3,375-story dataset before opening `/signals-vs-noise` publicly.
2. **Naming Preference:** Keep route `/signals-vs-noise` with title **"Signal, Noise & The Unsaid"** (or alternative like `/radar` or `/unsaid`)?
3. **Tone & Rigor Level:** Keep the strict **Counter-Apophenia Falsifier Gate** visible on every public card (so readers see *what would prove us wrong* and trust the intellectual honesty)?
