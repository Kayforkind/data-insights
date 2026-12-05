# Navigators Insights — Holistic Health, Symptom & Human Performance Atlas (Master Plan)

> **Recorded:** 2026-12-04  
> **Primary Repo Copy:** `D:\FreeBuff\data-insights\docs\HEALTH-EVIDENCE-AND-HUMAN-PERFORMANCE-ATLAS-PLAN.md`  
> **Obsidian Vault Mirror:** `G:\My Drive\Obsidian\Obs\Gemini\Projects\data-insights\03_HEALTH_EVIDENCE_AND_HUMAN_PERFORMANCE_ATLAS.md`  
> **Live Public Routes (100% Free & Un-Gated):** `https://insights.navigatorslab.com/health` & `https://insights.navigatorslab.com/health/[slug]`

---

## 1. Strategic Thesis: Why This Wins Traffic Over Generic AI & Static Health Blogs

Consumers search health symptoms, insect bites, supplement myths, confidence tactics, and leadership strategies millions of times a day. Generic AI chatbots summarize textbook definitions, while TikTok and YouTube Shorts flood viewers with 60-second fear-hooks and unproven supplement pitches.

**Navigators Insights** sits at the exact gap between the two as an independent **Data & Evidence Analytics Engine**:
1. **Daily 100-YouTube-Vlog & Shorts Synthesis:** Scans up to 100 real YouTube Shorts and Vlogs daily alongside live internet health news (`Biotech & Health`, `Motivation & Mindset`) and peer-reviewed clinical databases (`CDC`, `NIH / PubMed E-Utilities`, `Mayo Clinic`, `NEJM`, `JAMA`, `BMJ`).
2. **Critical Claim-by-Claim Audit:** Never repeats influencer tips uncritically — grades each viral piece of advice (`Supported`, `Nuanced / Overhyped`, `Unproven Marketing`, `Dangerous Myth`) and explains *why* creators get the mechanism wrong.
3. **Interactive Symptom, Exposure & Performance Dictionary:** Readers enter symptoms, exposures (e.g., *"tick with white star on back"*, *"hives 4 hours after beef"*, *"morning facial puffiness"*), or mindset/leadership challenges (*"freezing up in boardrooms"*, *"team burnout"*, *"can't sustain focus"*) and see **3-Tier Evidence-Weighted Likelihood Bands**:
   - **More Likely (Everyday / Primary Drivers)**
   - **Contextual / Exposure-Dependent**
   - **Less Likely — High-Severity Red Flags (Consult Physician / Emergency Care Immediately)**
4. **Visual-First Clinical & Neurobiological Reference:** Every entry combines **multiple verified Wikimedia Commons photographs** (macro insect ID, clinical rashes, anatomy, microscopy) plus a **custom precision inline SVG mechanism diagram** and sampled YouTube video cards.
5. **100% Free & Un-Gated (`/health` exempt from 60s Reader Gate):** Preserves consumer trust, urgent accessibility, and full Google Search / YMYL / AI Overview crawlability.

---

## 2. Holistic 2-Wing, 8-Section Architecture

### Wing I — Physical Health, Symptoms & Environmental Evidence (`body`)
1. **`infectious-vectors` — Bites, Vectors & Emerging Outbreaks:** Urgent ticks, mosquitoes, zoonotic risks, visual ID vs lookalikes, safe removal, and prevention (Flagship: *Lone Star Tick, Alpha-Gal Syndrome & Heartland Virus*).
2. **`symptoms-triage` — Symptom & Biomarker Decoder:** High-search-volume symptoms mapped from common everyday causes to rare red flags (Flagship: *"Cortisol Face," Morning Facial Puffiness & True Stress Biomarkers*).
3. **`nutrition-metabolism` — Nutrition, Gut & Metabolic Science:** Auditing viral diet & supplement wars against human RCTs (Flagships: *Seed Oils & Inflammation RCT Audit*; *Microplastics Exposure vs. Predatory Detox Clinics*).
4. **`sleep-longevity` — Sleep, Airways & Circadian Biology:** Airway safety, sleep supplements, and circadian light biology (Flagship: *Mouth Taping, Magnesium Mocktails & Undiagnosed Sleep Apnea Risks*).

### Wing II — Mind, Confidence, Motivation & Leadership Performance (`mind`)
5. **`confidence-presence` — Confidence & Executive Presence:** Somatic threat down-regulation, vocal authority, and competence loops vs viral "alpha body language" myths (Flagship: *High-Stakes Confidence & Executive Presence*).
6. **`leadership-decisions` — Leadership, Influence & High-Stakes Decisions:** Organizational neuroscience, SCARF social-threat hygiene, psychological safety, and conflict protocols (Flagship: *Leadership Under Pressure & The SCARF Decision Matrix*).
7. **`motivation-focus` — Motivation, Dopamine & Deep Focus:** Real striatal D2/D3 biology vs "dopamine detox" myths, task-initiation friction, and 90-minute ultradian blocks (Flagship: *Dopamine Detox Myths & Ultradian 90-Minute Focus Systems*).
8. **`stress-burnout` — Stress Resilience, Burnout & Nervous System:** Allostatic load, prefrontal exhaustion vs depression, and structural recovery (Flagship: *Occupational Burnout, Allostatic Load & Nervous System Recovery*).

---

## 3. YMYL, Google E-E-A-T & Legal Non-Responsibility Guardrails

- **No Individual Diagnosis & Zero Liability:** Every `/health` page displays a clear, calm **Informational Internet Synthesis & Non-Responsibility Banner** stating that outputs aggregate public health literature and critically audit online video claims for educational literacy only — never medical advice, diagnosis, or prescription guidance.
- **Emergency Triage Clarity:** Every physical-health entry isolates urgent red flags (e.g., anaphylaxis, throat swelling, chest tightness, high fever + low platelets after a tick bite, sleep apnea gasping) with direct instructions to seek licensed medical or emergency care immediately.
- **No Fabricated Credentials:** `MedicalWebPage` / `Article` + `FAQPage` JSON-LD accurately identifies `Navigators Insights Editorial & Data Synthesis Engine` with direct `citation` URLs to `CDC`, `NIH/PubMed`, `NEJM`, `JAMA`, and `Mayo Clinic` — never inventing fake MD reviewers.
- **Zero Dangerous Viral Hacks:** Every entry explicitly includes a **"What to Avoid"** block debunking harmful social-media advice (burning attached ticks with matches/oil, taping over obstructed airways, \$2,000 unproven microplastic blood cleanses).

---

## 4. Daily Autonomous Pipeline & 50-Topic Expansion Queue

- **Daily Cron Pass (`src/lib/health/dailyPipeline.ts`):**
  1. Scans up to **100 YouTube Vlogs & Shorts** via rotating keyless YouTube search queries + 10 curated medical/neuroscience/leadership YouTube Channel Atom XML feeds + archived `Biotech & Health` / `Motivation & Mindset` KV stories.
  2. Cross-references **NCBI PubMed E-Utilities (`esearch` + `esummary`)** and **Wikimedia Commons** bitmap photography.
  3. Synthesizes and validates 1 new queued dictionary entry per 24h cycle into `STORE_KV` (`health-atlas-dynamic.json`) and logs scan totals in `health-vlog-ledger.json`.
- **Priority Next-Wave Dictionary Queue (40+ Topics Stored in `UPCOMING_HEALTH_TOPICS`):**
  - *Vectors & Outbreaks:* Blacklegged Deer Tick & Lyme Bullseye Lookalikes; H5N1 Avian Flu & Raw Milk Claims; Dengue & Aedes Mosquito Prevention; Norovirus vs Food Poisoning; Bed Bugs vs Flea & Spider Bite Identification.
  - *Symptoms & Biomarkers:* Persistent Afternoon Fatigue (Ferritin, B12, Thyroid); Waking Up at 3 AM Every Night; Chronic Bloating & SIBO Myths; Tension Headaches vs Migraine Aura; Heart Palpitations, Electrolytes & Caffeine; Hair Thinning & Telogen Effluvium; Cold Hands/Feet & Raynaud's vs Iron Deficiency.
  - *Nutrition & Metabolism:* Berberine vs GLP-1 "Nature's Ozempic" Claims; Apple Cider Vinegar Glucose Hacks; Creatine Monohydrate for Cognition & Aging; Raw Milk vs Pasteurization Evidence; Intermittent Fasting & Muscle Retention; Artificial Sweeteners & Gut Microbiome; Electrolytes & Sodium Myths; Collagen Peptides vs Dietary Protein.
  - *Sleep & Longevity:* Blue-Light Glasses vs Lux Intensity; Cold Plunge Timing & Muscle Hypertrophy Blunting; Zone 2 Cardio & VO2 Max Longevity Curves; Melatonin Overdosing (0.3mg vs 10mg Gummies); Creatine + Sleep Deprivation Recovery.
  - *Confidence, Leadership, Motivation & Stress:* Imposter Syndrome in Senior Technical Roles; Recovering After Public Speaking Blunders; Giving Hard Feedback Without Triggering Defensiveness; Managing Up to Volatile Executives; Negotiating Compensation Without Anchor Collapse; Overcoming Chronic Procrastination & Perfectionism; Managing Information Overload & Doomscrolling; Rebuilding Identity & Confidence After a Layoff; High-Trust Asynchronous Leadership; Deep Work for Neurodivergent Brains; Breathwork (Box Breathing vs Physiological Sigh vs Wim Hof Safety).


---

## 5. Locked Design System & Standing Nano Banana Visual Craft Mandate (Locked 2026-12-05)

1. **Main `/health` Hub — LOCKED to Hub Concept B (*Interactive Body & Brain Map Triage Hub*):**
   - Daylight editorial paper canvas (`#FCFCFA`) with crisp `#18181B` `2px` ink borders and hard editorial offset shadows (`shadow-[4px_4px_0px_#18181B]`) matching Concept 5.
   - Left Hero Stage: Bespoke text-free Nano Banana bioluminescent dual torso + sagittal brain anatomical plate (`/health-atlas/hub-body-mind-map.jpg`) overlaid with 8 clickable interactive HTML/React zone pin pills (`Skin & Bites`, `Airways & Sleep`, `Gut & Diet`, `Stress Hormones`, `Confidence`, `Leadership`, `Deep Focus`, `Burnout`) and precision SVG leader dots (`HealthHubConceptBClient.tsx`).
   - Right Hero Stage: Live-filtering **Matched Evidence Dossiers** Concept-5-styled cards showing each dossier's bespoke Nano Banana studio thumbnail, concise headline, and stamped `SUPPORTED` / `MYTHS` scorecard pills.
   - Signature Middle Strip: **`LIVE DAILY AUDIT: 100 YOUTUBE SHORTS SCANNED`** with playable YouTube audit thumbnails linking directly into each dossier's `#viral-audit` breakdown.

2. **Individual `/health/[slug]` Pages — LOCKED to Concept 5 (*Wired × Examine.com Visual Magazine*):**
   - 50/50 asymmetric bordered hero with bold consumer headline + perforated green/amber/crimson Truth Scorecard on the left and a bespoke `16:9` Nano Banana studio editorial hero (`/health-atlas/heroes/hero-*.jpg`) on the right.
   - Preserves all verified Wikimedia Commons clinical/macro photographs inside Section 05 (`#visual-plates`) alongside the precision inline SVG mechanism diagram.

3. **Standing Visual Craft Law Going Forward (All Future Pages & Dossiers):**
   - Every new flagship page, section hub, or Health & Mind dossier MUST pair real verified evidence photography with bespoke **text-free 16:9 Nano Banana / `image-generator` museum-grade editorial artwork**.
   - Mandatory QA Pipeline: Visually inspect every generated image via `read_file` (confirming zero unwanted embedded text, clean Steelyard balance, and zero visual defects), optimize via `sharp` (`1440×810`, `mozjpeg` quality `86`, verified `0xFFD8..0xFFD9`), and serve directly from Cloudflare Static Assets (`public/health-atlas/` or route-specific `public/` asset folders) at `\$0` Worker CPU overhead.

---

## 6. 800+ Story Scale Architecture & Continuous 30-at-a-Time Engine (Shipped 2026-12-05)

1. **832-Topic Master Blueprint (`src/lib/health/topicBlueprint800.ts`):**
   - 16 sub-topics (`hair-scalp`, `teeth-oral`, `skin-dermatology`, `gut-digestion`, `nutrition-supplements`, `hormones-metabolism`, `sleep-airways`, `pain-posture`, `eyes-ears-head`, `heart-longevity`, `bites-infections`, `toxins-environment`, `confidence-speaking`, `leadership-career`, `focus-habits`, `stress-relationships`), 52 unique topics each = **832 unique SEO dossiers**.
2. **Batch #1 Shipped Live (`39` Total Flagship Visual Guides):**
   - Added **30 deep SEO dossiers** (`src/lib/health/batches/batch-01.json`), each with a visually verified `1440×810` text-free Nano Banana hero (`/health-atlas/heroes/hero-*.jpg`), 3 verified `HTTP 200` Wikimedia Commons clinical photos, 3 real YouTube explainers, 5–6 balanced claims (`Supported` vs. Myths), dynamic topic-specific SVG schematic, and 4+ primary PubMed/CDC/NIH/Cochrane references.
3. **Reader-First UX Upgrades Applied Across Every `/health/[slug]` & `/health` Page:**
   - **Evidence-Based Hope & Realistic Outlook (`#what-gives-hope`)** directly under the 4-Step Action Strip.
   - **Side-by-Side Supported vs. Myths Board** with proportional Evidence Balance Meter inside Section 02 (`#viral-audit`).
   - **Related Videos Moved to the Bottom** as Section 07 (`#related-videos`) after Section 06 (Primary References).
   - **Interactive Community Comments & Discussion** as Section 08 (`#comments`), powered by per-slug KV storage (`health-comments--<slug>.json`) and rate-limited/moderated `GET`/`POST /api/health-atlas/[slug]/comments` with 4 perspective tags.
   - **16 Sub-Topic Filter Pills + Crawlable `24`/Page Pagination (`?sub=`, `?page=`)** on `/health` + `BreadcrumbList` JSON-LD on every `/health/[slug]`.
4. **Batch #2 Shipped Live (`69` Static Flagships / `70` Live Visual Guides across All 16 Sub-Topics):**
   - Added **30 deep SEO dossiers** (`src/lib/health/batches/batch-02.json`) evenly spanning all 16 sub-topics (Hair, Teeth, Skin, Gut, Nutrition, Hormones, Sleep, Pain & Posture, Eyes, Heart & Longevity, Bites & Infections, Toxins & PFAS, Confidence & Salary, Leadership & Remote Focus, Focus & Procrastination, Breathwork & Sunday Scaries) with 30 visually verified `1440×810` text-free Nano Banana heroes (`public/health-atlas/heroes/hero-*.jpg`), 3 verified `HTTP 200` Wikimedia Commons photos, and 3 real YouTube explainers per dossier.
   - Upgraded `topicBlueprint800.ts` and `scripts/generate-health-batch.mjs` with **16-sub-topic round-robin interleaving** so Batch #3 (`#70–#99`) through Batch #27 (`800+`) automatically span every Body & Mind category evenly.
5. **Batch #3 Shipped Live (`99` Static Flagships / `100` Live Visual Guides across All 16 Sub-Topics & 5 Crawlable Pages):**
   - Added **30 deep SEO dossiers** (`src/lib/health/batches/batch-03.json`) spanning all 16 sub-topics with zero cannibalization (Finasteride, Ketoconazole, Early Cavities, Tongue Scraping, Niacinamide, Slugging, 2 Green Kiwis vs. Psyllium/Senna, Gluten vs. Fructans, Omega-3 & AFib, 30g Protein Limit Myth, Normal TSH vs. Reverse-T3, Cycle Syncing, Magnesium L-Threonate vs. Glycinate, Sleepy Girl Mocktail, Anterior Pelvic Tilt, TMJ & Masseter Botox, Eye Floaters, Eyelid Myokymia, Home BP Cuff Mistakes & Wall Sits, Beetroot Nitrate, Bed Bugs vs. Fleas, Heavy Metals in Chocolate & Protein Powder, Vocal Authority, Hostile Q&A Bridging, Decision Fatigue, Peer-to-Manager Transition, Body Doubling, 66-Day Habit Curve, 2 AM Rumination, and People-Pleasing Boundaries), paired with 30 visually QA'd `1440×810` Nano Banana heroes (`3.16 MB` on Cloudflare Static Assets).
6. **8-Batch Wave Launch (`Batches #4–#11`) Shipped Live (`339` Static Flagships / `340` Live Visual Guides across All 16 Sub-Topics & 15 Crawlable Pagination Pages):**
   - Added **240 deep Concept 5 SEO dossiers** (`src/lib/health/batches/batch-04.json` through `batch-11.json` — `180` Body + `60` Mind; exactly `15` new guides across every one of the 16 sub-topics with zero near-duplicate cannibalization), paired with **240 individually visually QA'd (`read_file`), text-free `1440×810` Nano Banana / Google Flow `Nano Banana 2.1` editorial heroes** (`public/health-atlas/heroes/hero-*.jpg`), `720` verified `HTTP 200` Wikimedia Commons scientific reference plates, `720` real YouTube explainer links, and `960+` peer-reviewed primary citations.
   - **Worker Bundle & Hub Payload Scale Refactor (`src/lib/health/search.ts`):** Decoupled client-safe search/scorecard helpers and slim `toHealthHubClientEntry(...)` card projections out of `catalog/registry.ts` so static JSON batches remain 100% server-only, keeping the Cloudflare Worker bundle well under the `10 MB` gzipped limit and `/health` RSC HTML lean at 340+ visual guides.
   - **Remaining Blueprint Queue:** `502` interleaved queued blueprint topics remain across all 16 sub-topics for `Batch #12` (`#340–#369`) through `Batch #27` (`800+`).
7. **Continuous 30-at-a-Time Batch Pipeline:**
   - Sharded KV storage (`health-atlas-batch-01..30.json`, 30 entries/shard, indexed by `health-atlas-shards-index.json`), `batchSize: 1..30` on `POST /api/health-atlas/scan`, automatic `pushIndexNow` notification, and `npm run health:batch` (`scripts/generate-health-batch.mjs`) for seamless `Batch #12` through `Batch #27` (`800+`).
