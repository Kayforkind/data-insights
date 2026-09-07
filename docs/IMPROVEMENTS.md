# Improvement Roadmap — verified against the codebase

Status legend: ✅ exists and verified · 🔧 implemented in this pass · 🔨 implemented in the follow-up pass · 🟡 partial · ❌ not yet (planned)

## Verification summary

The previous listing was broadly accurate but contained claims that didn't match reality:

- "Source health monitoring" — uptime numbers existed but were **partly fabricated**: `uptime.ts`
  seeded every source with randomized fake history on first read, so the dashboard showed invented
  percentages. 🔧 fixed (honest, real-records-only tracking).
- "Add retry and backoff" — ingest had zero retries (one try per source per tick). 🔧 implemented.
- "Deduplication" — only URL normalization inside one source. The same story syndicated by two
  sources produced two independent stories. 🔧 implemented (cross-source title dedup with `alsoOn`).
- "Add usage budgets / abuse protection" — `/api/refresh` (full re-ingest) and
  `/api/ideas/generate` (LLM spend) were unauthenticated and unthrottled. 🔧 implemented.
- "Provider health tracking" — none existed. 🔧 implemented (circuit breaker).
- "Add health endpoints" — none existed. 🔧 implemented (`/api/health`).
- "Tests" — zero test files in the repo. 🔧 core-logic suite added (`node:test`, no new deps).
- "Assessment versioning" — partial: `model` + `generatedAt` persisted, no version stamp. 🟡 kept
  as roadmap (schema migration is bigger than it looks).
- "Cache model responses by content hash" — enrichment is already persisted per story id, which
  achieves this for unchanged stories; cross-source sharing now comes free via dedup. ✅
- "Move from JSON storage to SQLite" — JSON store is serialized, atomic (tmp+rename), capped at
  2,000 stories; fine at current scale. ❌ deferred until archive > ~5k or multi-process deploy.

## What exists and is verified ✅

- Free-provider chain (OpenRouter → Groq → Kilo Code → deterministic fallback), live model
  discovery with 10-min cache, JSON extraction, quality gates, deterministic fallback.
- Append-only story archive: stable permalink ids, atomic writes, serialized writes, 2,000-story cap.
- Self-healing category backfill on read (persisted "Other" gets re-classified).
- Rights model: 280-char excerpt cap, no full text, no `content:encoded`, arXiv title-only.
- Autonomous 5-min scheduler: ingest → enrich 6 → spark 2 ideas, without a browser open.
- MCP server: `get_live_posts`, `search_live_posts`, `generate_ideas` only; daily/weekly reports
  intentionally unexposed and rejected.
- Contributor persona system with locally generated SVG portraits.
- Idea engine: problem-first, story-linked, format-diverse, quality-gated, persistent.
- PWA manifest, mobile tab bar, reduced-motion-aware themed category pages.

## Implemented in this pass 🔧

1. **Cross-source deduplication** — normalized-title matching at merge time; duplicate entries
   collapse into the canonical story and record `alsoOn: SourceId[]`, surfaced as "Also on …".
2. **Honest source health** — `sourceHealth.ts` tracks attempts, failures, latency, last error,
   and consecutive failures per source, per process; `/api/health` exposes a summary. Uptime
   display now uses only real recorded checks (no seeded randomness).
3. **Ingest resilience** — one automatic retry with backoff per source per tick, classified
   transient errors, per-source latency measurement.
4. **Rate limiting** — token bucket per IP: refresh 1/60s, idea generation 8/hour; refresh also
   guarded against concurrent double-runs.
5. **Provider circuit breaker** — a provider that fails 5× consecutively is skipped for 5 minutes.
6. **`/api/health`** — process uptime, scheduler heartbeat, archive/idea counts, source health,
   provider key presence (booleans only; never values).
7. **Portal pagination** — `/api/portal?limit=&offset=` (bounded), default behavior unchanged.
8. **Test suite** — `npm test` (Node's built-in runner, TS stripped natively on Node ≥24):
   entity decoding, excerpt caps, content basis, categorization, dedup, stable ids, rate limiter,
   uptime honesty, contributor coverage, quality gate.

## Implemented in the follow-up pass 🔨

The remaining roadmap items, now built and tested:

1. **Correction/revision handling** — when a source rewrites a headline after we archived it,
   the previous title is preserved in `revisions[]` (last 10 kept) with a timestamp. Story pages
   render a correction log; cards show an "Updated" chip. `detectRevision` ignores cosmetic
   differences (case/punctuation) via the same title-key logic as dedup.
2. **Assessment version stamps + re-run policy** — `StoryEnrichment.assessmentVersion` (current:
   v3). `enrichTopStories` re-runs assessments stamped older than the current version, bounded to
   the newest 80 stories per tick, so a prompt change converges without mass re-billing.
3. **Raw ingestion record retention** — `lib/rawLog.ts` keeps the last 48 ingest runs (≈4h at the
   5-min schedule) with per-source ok/items/latency/error and a small item sample, written to
   `.data-insights/raw/ingestion-runs.json`. Summarized by `/api/metrics`.
4. **Full-text search API + page** — `/api/search?q=&category=&topic=` and `/search`: weighted
   lexical scoring (title > topics/categories/entities > summary/excerpt), AND semantics,
   recency tiebreak, matched-field reporting. Pure, dependency-free, tested.
5. **Saved searches** — per-browser (localStorage), stored on `/search`, 12 max.
6. **Trend detection** — `lib/trends.ts` computes momentum (last 24h ÷ 6-day baseline) per topic
   and section; `/trends` page plus `/api/trends` and an MCP `get_trends` tool.
7. **Related-story graph** — `lib/related.ts` scores shared topics/categories/title
   tokens/syndication; story pages show "Related stories" with reasons (replacing the generic
   "more stories" block when good matches exist).
8. **Cross-story theme synthesis** — `lib/themeSynthesis.ts` clusters recent stories by primary
   section (72h window, min 2), writes a connected thesis (LLM with gate; deterministic
   fallback), persisted in `themes.json`, shown on `/trends` and run by the scheduler.
9. **Idea validation plans** — every new idea carries a falsifiable hypothesis, first cheap
   experiment, prove/kill metric, week-one steps, and cost estimate; rendered as an expandable
   panel on idea cards. The deterministic fallback also produces one.
10. **Followed categories** — `+ Follow` on every category page (localStorage), surfaced as a
    merged "Following" tab first in the river. No server state, no account.
11. **Multi-reactions** — Like / Insight / Spark on story pages (`ReactionsBar`), aggregates in
    `reactions.json` with automatic migration of the legacy likes.json; legacy like API kept as
    a delegate so old clients keep working.
12. **CI** — `.github/workflows/ci.yml` runs typecheck → lint → tests → production build on
    Node 24 for pushes/PRs.
13. **Backup/export** — `npm run export` snapshots every data store into
    `backups/export-<timestamp>/` with a `manifest.json` (file sizes + record counts).
14. **Observability metrics** — `/api/metrics`: process uptime, scheduler heartbeat, per-source
    health, cumulative LLM provider success/failure/breaker counters, retention summary,
    storage counts. Values only, never credentials.
15. **Moderated comments with agent replies** — every story has a comment section. Reader
    comments are moderated in two layers (deterministic rules always on; an LLM verdict for
    hate/harassment/spam when the deterministic pass is clean; unclear cases surface as
    "awaiting review"). The story's house contributor then replies short and in character
    (LLM with a deterministic fallback), and every agent draft passes the same safety gate
    before persisting. Comment posting (5/min per IP) and on-demand replies (3 burst, 6/hour)
    are rate-limited; background reply generation runs after each approved comment.

## Roadmap (remaining, in priority order)

- **Reliability & trust:** MCP auth if ever exposed beyond localhost; excerpt-level change
  detection (headline rewrites are handled; teaser-only edits are ignored by design).
- **Product usefulness:** semantic/embedding search alongside the lexical scorer; story timeline
  view combining revisions + related events; notification settings.
- **Scale & operations:** SQLite migration behind the existing store API; background job queue
  split (fetch/parse/assess/ideas); read-only authenticated HTTP agent API.
- **Advanced:** scenario forecasting with explicit uncertainty; collaborative idea workspaces;
  cross-story thesis editing (human-in-the-loop synthesis).

---

## Visual-plan phases 0–6 deep audit (this pass)

Reviewed every implemented phase against `docs/visual-plan.md`, the running site, and the
typecheck/test suite. Findings below are verified against the code, not remembered.

### Repairs made this pass 🔧

1. **`lib/inspiration/synthesize.ts` rebuilt** — a failed turn had clobbered it with an early
   prototype (wrong `PersonDossier` shape, missing `normalizeDossier`/`wingStudioChecks`), which
   broke the wing route, the ideas page, the store's read-time migration, and the pipeline.
   Rebuilt to the current schema: LLM dossier synthesis via `chatJSON` with a strict gate,
   deterministic fallback honestly labeled `model: "deterministic"`, `videoStudy`/`sourceCoverage`
   computed from what providers actually returned (never claimed as "watched"), and live shallow
   studio market checks with a 24h cache and the four honest statuses.
2. **`lib/enrich.ts` de-duplicated** — the FreeLLMAPI helper block (constants, base resolver) was
   pasted twice, so the module did not compile.
3. **Keyless FreeLLMAPI was silently inert** — `chatJSON` skipped any provider without an API key,
   but the local FreeLLMAPI router accepts unauthenticated requests. Providers now carry a
   `keyOptional` flag; the Authorization header is omitted instead of being set to `Bearer undefined`.
   This makes the primary provider actually run without `.env` configuration (previously it needed
   `FREELLMAPI_API_KEY=` to be set even to an empty value).
4. **Verified:** typecheck clean, 142/142 tests pass, 12 routes 200 (including the Sam Altman wing,
   admin panel, patterns, and community ideas pages).

### Confirmed healthy ✅

- **GL budget honored:** exactly 4 WebGL contexts exist in code — `AtriumSky` (home hero),
  `InspirationHero` (hall/wing heroes), `PortraitLamp` (wing portrait), `Constellation`
  (Observatory). The wing route runs 2 live contexts (hero + lamp), the plan's cap. All four:
  DPR capped at 1.5, pause when tab hidden and when scrolled off-screen, single static frame under
  `prefers-reduced-motion`, painted-gradient/CSS fallback when WebGL is unavailable. The
  `Constellation` is the only data-carrying shader, and every star/edge is backed by a real
  stored record.
- **Reduced-motion coverage** exists in all 10 animated/moving components plus globals.css.
- **Honesty labels survived the visual pass:** `METADATA ONLY`, study states, provider method
  labels (`keyless / official-api / opencli-browser / yt-dlp / piped`) are intact in the wing,
  film room, and archive views.
- **The known WebKit GLSL hazard** (nested calls as `mix()` args, `noise*` reserved) is fixed in
  both `AtriumSky` and `InspirationHero` — the hall's hero now actually renders GL on WebKit.
- **Broadsheet details verified live:** drop cap (~49.5px), engraved dateline (non-wrapping),
  reading-progress line, dossier-folder cover with the 560ms flap, museum-label 5W1H keys.
- **Observatory honesty:** dials count real momentum values on a declared 0–5× scale; the
  constellation's edges are real co-occurrences (≥2 archived stories, strongest 24).
- **Engine/Control rooms:** `EngineRails` (labeled SVG stations), `TelegraphTape` (honest
  empty-state), brass-framed Control Room status board rendering real pipeline state.

### Improvement list (prioritized)

**P0 — correctness/trust (do first)**
1. **FreeLLMAPI in the inspiration pipeline needs a smoke test** — the dossier synthesizer now
   calls the router keyless; verify one end-to-end research run against the live local router and
   record which pool member answered (`x-routed-via`) in the archive. *(Half-done this pass:
   wiring verified, live call not yet exercised in this session.)*
2. **`sourceCoverage.x` always `no-result`** unless an X provider adapter is configured — the UI
   should say "X research requires configuration" rather than showing a bare no-result row when
   `researchXOfficial`/`researchXOpenCli` are both unconfigured. Small honesty-label fix in
   `coverageFrom` (needs an "unconfigured" status distinct from "answered, nothing found").
3. **`FREELLMAPI_BASE_URL` override is a full URL but named "base"** — it must be the complete
   `/v1/chat/completions` endpoint. Rename to `FREELLMAPI_CHAT_URL` (keep the old var as alias)
   or document loudly; as-is it's a deploy-time footgun.

**P1 — product value**
4. **Dossier quality gate is binary** — the draft validator accepts a 2-paragraph story; the hall
   rooms deserve a richer gate (min story words, ≥1 ledger entry attempted) with a "thin dossier"
   flag the wing can surface instead of silently showing sparse rooms.
5. **Forecast tracking → Future page** — `learningForecasts` exist per leader and
   `forecastTracking.ts` records evaluations, but there is no cross-leader Future view
   (immediate / short / long horizons). The data model already supports it; only the page is
   missing.
6. **Studio ideas have no per-idea permalink** — community builds anchor to idea *names*; a slug
   would let visitors link to "the Altman ideas that spawned this build".
7. **Constellation has no pointer interaction** — the plan allows it; tap-to-highlight a topic
   star (with its real momentum readout) would make the data-carrying shader earn its keep on mobile.
8. **Telegraph tape is snapshot-only** — wire it to the existing scheduler heartbeat
   (`/api/health` already exposes ticks) with a 30s poll so the Engine Room feels alive.

**P2 — craft/operations**
9. **`HallOfFame.tsx` is 1,072 lines** — extract room components (Life, Claims, Work, Mind,
   Ledger, Archive) into `components/inspiration/rooms/`; the room skeleton is already uniform.
10. **`providers.ts` (896) and `research.ts` (807) overlap** — both define UA constants, caps,
    fetch-with-timeout helpers; extract a shared `http.ts`.
11. **CSS is one 731-line file** — the brass/museum/dial/film treatments would read better split
    per-room (`atrium.css`, `hall.css`, `observatory.css`) with the clock tokens staying global.
12. **Mobile pass pending** for the Observatory sky legend and wing floor-plan rail (verified at
    one width only, per earlier phase notes).
13. **`/sources` route 404s while `SiteNav` has no Sources link** — either the sources dashboard
    moved under `/admin` (then nothing to do) or the route was dropped (then restore it; the
    health API already feeds it).
14. **Test coverage for the rebuilt synthesizer** — unit tests for `normalizeDossier` migration
    (old dossier + new fields), the fallback dossier shape, and `wingStudioChecks` status
    boundaries (`similar-exists` vs `partially-served`).
