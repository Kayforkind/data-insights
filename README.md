# Data Insights

A founder intelligence platform that turns public technology, startup, research, security, and industry signals into daily and weekly decision briefs.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Autonomous operation

A background loop (started via `src/instrumentation.ts`) re-ingests every source, enriches the newest un-analyzed stories, and sparks ideas from the highest-signal assessments **every 5 minutes**, even with no browser open. Open pages additionally poll for new content every 90s, so the UI updates itself. Older stories are never deleted — the archive is append-only.

Set free-provider credentials in `.env.local` — `OPENROUTER_API_KEY`, `GROQ_API_KEY`, and/or `KILOCODE_API_KEY`. The chain tries OpenRouter free models, Groq, Kilo Code, and finally a deterministic local assessment. Never commit credentials; `.env.local` is gitignored.

## Inspiration research providers

The leader dossier uses a layered, explicit provider chain. It does **not** use this review browser as a hidden production dependency:

1. **Official server APIs (deployable):** set `YOUTUBE_API_KEY` for video metadata/comments, `REDDIT_CLIENT_ID` + `REDDIT_CLIENT_SECRET` (+ optional `REDDIT_USER_AGENT`) for Reddit OAuth search/comments, and `X_API_BEARER_TOKEN` for X API timelines/search. These paths are suitable for a long-lived deployed worker, subject to each platform's terms, quotas, and access tier.
2. **OpenCLI browser worker (optional):** set `INSPIRATION_BROWSER_RESEARCH=1` (or `OPENCLI_LEADER_RESEARCH=1`) on a machine that owns a running Chrome session with the OpenCLI Browser Bridge extension, and optionally set `OPENCLI_BIN`, `OPENCLI_PROFILE`, `OPENCLI_SITE_SESSION`, and `OPENCLI_TIMEOUT_MS`. OpenCLI supports `youtube search/transcript/comments`, `reddit search/read`, and `twitter search`; it uses the worker's own logged-in session. It is not appropriate for a serverless request or for borrowing an editor's desktop session.
3. **yt-dlp caption worker (optional):** set `INSPIRATION_YTDLP=1` and ensure `yt-dlp` (and its current YouTube JavaScript/runtime dependencies) is installed on the worker; optionally set `YTDLP_BIN`. This is a best-effort extractor, not a guarantee against platform blocking. The app stores only bounded caption notes, never a full transcript.
4. **Public fallbacks:** Piped/public JSON and web/news discovery remain best-effort fallbacks. They can return metadata without captions, and the dossier labels that state rather than calling it a watched study.

Example local worker configuration (never commit real values):

```dotenv
YOUTUBE_API_KEY=
REDDIT_CLIENT_ID=
REDDIT_CLIENT_SECRET=
REDDIT_USER_AGENT=data-insights/1.0 by your-reddit-username
X_API_BEARER_TOKEN=
INSPIRATION_BROWSER_RESEARCH=0
OPENCLI_PROFILE=
OPENCLI_SITE_SESSION=persistent
INSPIRATION_YTDLP=0
YTDLP_BIN=yt-dlp
```

Provider state is exposed without secrets at `GET /api/health` and on each dossier's archive/coverage panel. `returned` means evidence actually arrived; `no-result` means an enabled/attempted path returned nothing; `not-configured` means no direct provider path is available. `metadata-only` means a video record exists but no caption evidence was returned — it is never equivalent to watched. Production automation requires a long-lived Node worker and persistent storage; serverless deployments cannot keep the scheduler, JSON archive, Chrome session, or local CLI alive.

## Reliability & operations

- **Cross-source dedup** — the same wire story syndicated by multiple feeds is collapsed into the canonical (earliest) story; extra sources are recorded as `alsoOn` and shown as "Also on …" chips on cards and story pages.
- **Ingest resilience** — every source fetch gets one automatic retry with backoff, and real per-source health (attempts, failures, latency, last error) is tracked in `lib/sourceHealth.ts`. Uptime displays only real recorded checks — no seeded/simulated history (a fresh server shows "—" until real runs accumulate).
- **Provider circuit breaker** — a provider that fails 5× consecutively is skipped for 5 minutes so the assessment chain stays fast.
- **Rate limits** — `POST /api/refresh` (2 burst, 1/min per IP, plus a single-run concurrency guard) and `POST /api/ideas/generate` (4 burst, 8/hour per IP) return `429` with `Retry-After`.
- **Correction log** — when a source rewrites a headline after we archive it, the previous title is preserved in `revisions[]` (last 10) with a timestamp; story pages render the correction log and cards show an "Updated" chip. Cosmetic edits (case/punctuation) are ignored.
- **Assessment versioning** — every assessment carries an `assessmentVersion` stamp; the scheduler re-runs out-of-date assessments (bounded to the newest 80 stories per tick) so prompt/schema upgrades converge without mass re-billing.
- **Raw ingestion retention** — the last 48 ingest runs (per-source ok/items/latency/error + an item sample) are kept in `.data-insights/raw/ingestion-runs.json` for debugging and audit.
- **Health & metrics** — `GET /api/health` exposes scheduler heartbeat, storage counts, source-health summary, and provider key *presence* (booleans, never values). `GET /api/metrics` exports cumulative provider counters, per-source health, retention summary, and archive sizes.
- **Pagination** — `GET /api/portal?limit=&offset=` is bounded (≤100/req) and returns `total`.
- **Backup/export** — `npm run export` snapshots every data store into `backups/export-<timestamp>/` with a `manifest.json` of file sizes and record counts.
- **CI** — `.github/workflows/ci.yml` runs typecheck → lint → tests → production build on Node 24 for pushes and PRs.
- **Tests** — `npm test` runs the core-logic suite on Node's built-in runner (rights, categories, dedup, stable ids, rate limiter, uptime honesty, contributor coverage, quality gates, search scoring, trend momentum, related-story scoring, revision detection, reaction math, theme clustering). `npm run typecheck` for TypeScript.

Verified roadmap and future work: see [docs/IMPROVEMENTS.md](docs/IMPROVEMENTS.md).

## Product surfaces

- `/` — merged homepage: latest-news slider, category-filtered news river (**Top News**, AI, Software & Dev, Gaming, Cybersecurity, Politics, US Domestic, State Domestic, International, Business, Consumer Tech, Biotech, Climate, Space, Research, Other), condensed source registry and theme map
- `/story/{id}` — per-story permalink with a contributor-led **editorial assessment** (summary, key points, why-it-matters, entities), 5W1H classification, sparked ideas, Like/Insight/Spark reactions, a correction log when the source rewrote the story, scored related stories, and a **moderated comment section** where the house contributor replies to readers in character. Every card links here. Stories are archived append-only, so permalinks and older stories survive refreshes.
- `/search` — weighted full-text search over the whole archive (titles count most, then topics/sections/entities) with category/topic filters and per-browser saved searches.
- `/trends` — what's accelerating: topic and section momentum (last 24h ÷ 6-day baseline) plus **cross-story themes** — multi-story theses the engine synthesizes when several live stories point at the same shift.
- `/category/{slug}` — immersive themed category pages (per-section colors, animated SVG backdrops, Three.js scenes for Gaming/Space, live ticker, engine radar)
- `/ideas` — the **idea engine**: problem-first product/startup ideas distilled from each story's assessment (problem, the spark → source story, description, audience, why-now, MVP, novelty/feasibility), each with an expandable **validation plan** (falsifiable hypothesis, cheapest first experiment, prove/kill metric, week-one steps, cost estimate), filterable by section with on-demand "⚡ Spark ideas" and autonomous generation every 5 min
- `/portal` — redirects to `/` (kept for old links)
- `/report` — daily 5W1H report
- `/weekly` — weekly synthesis with themes, momentum, opportunities, risks, and experiments
- `/weekly/print` — print-optimized weekly report; use **Print → Save as PDF**
- `/command-center` — search and filter workspace with analyst recommendations
- `/history` — persisted daily report archive
- `/sources/{id}` — source assessment and availability history
- `/topics/{slug}` — topic deep dive and current signals

## Agent interfaces

JSON APIs:

```text
GET /api/portal
GET /api/report
GET /api/weekly
GET /api/analyst
GET /api/history
GET /api/capabilities
```

CLI (requires the app to be running):

```bash
npm run cli -- daily
npm run cli -- weekly
npm run cli -- analyst
npm run cli -- search robotics
npm run cli -- capabilities
```

Set `DATA_INSIGHTS_URL` when the app is not on localhost:

```bash
DATA_INSIGHTS_URL=https://your-host.example npm run cli -- weekly
```

MCP stdio adapter:

```bash
DATA_INSIGHTS_URL=http://localhost:3000 node scripts/mcp-server.mjs
```

The MCP server exposes only live-post and idea tools:

- `get_live_posts`
- `search_live_posts` (backed by the weighted search API; optional `category`/`topic` filters)
- `get_trends` (topic/section momentum + cross-story themes)
- `generate_ideas`

Daily reports, weekly reports, and analyst recommendations are deliberately excluded from MCP access. They remain available only in the human-facing application.

Example MCP client configuration:

```json
{
  "mcpServers": {
    "data-insights": {
      "command": "node",
      "args": ["scripts/mcp-server.mjs"],
      "cwd": "/absolute/path/to/data-insights",
      "env": { "DATA_INSIGHTS_URL": "http://localhost:3000" }
    }
  }
}
```

Contributor personas are fictional house identities with generated editorial portraits (`public/avatars/{id}.jpg`, produced by `npm run avatars` via the free Pollinations image API — deterministic seeds, consistent painted style). If an image is missing it falls back to locally drawn SVG art, so the site never shows a broken avatar. To use Grok Imagine or Google Flow instead, generate images yourself and save them as `public/avatars/{id}.jpg` with the same filenames — no code changes needed. They also staff the comment sections: after a reader posts, the story's primary contributor answers short and in character (LLM with a deterministic fallback), and every draft passes the same safety gate as reader comments before it is persisted.

Comments are moderated in two layers: deterministic rules (prohibited language, link spam, contact harvesting, gibberish, shouting, length caps) always run, and an LLM verdict (hate/harassment → removed, spam/off-topic → pending) runs when the deterministic pass is clean. Unclear cases surface as "awaiting review" rather than being silently shown. Comment posting is rate-limited per IP (5/min), and on-demand agent replies are rate-limited too (3 burst, 6/hour). The idea engine deliberately varies the output format — game, software, security product, service, hardware, or other venture — while requiring a concrete problem, story-grounded inspiration, and a buildable first step.

## Without a publisher license

This is an aggregator, not a reprint site.

**Shipped:** headlines, canonical URLs, timestamps, public API metadata (Hacker News, GitHub), RSS/Atom teasers capped at 280 characters, **feed/API thumbnails the publisher already attached**, and original 5W1H classification.

**Not stored or shown:** article HTML, `content:encoded`, ArXiv abstracts, scraped `og:image` from article pages, or paywalled bodies.

The river is `/portal`. Refresh the live feed with the **Refresh** button (also `POST /api/refresh`). The machine-readable form is `GET /api/portal`.

