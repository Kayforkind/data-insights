# Perspectives Engine — Setup & Operations

> The "What the world is saying" layer: diverse voices, many languages, synthesized into
> every story. Plan notes live in the Obsidian vault (`E:\Obs\Obs\History\DataInsights`).

## Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `YOUTUBE_API_KEY` | recommended | — | Enables Data API v3 search (100 units) + commentThreads (1 unit). Without it the engine is watchlist-RSS + yt-dlp only. |
| `INSPIRATION_YTDLP` | optional | off (`1` to enable) | Keyless yt-dlp fallback for search + comments. Slower; keep as fallback only. |
| `PERSPECTIVES_ENABLED` | optional | on (`0` to disable) | Turns the scheduler perspectives pass on/off. |
| `PERSPECTIVES_PER_TICK` | optional | `3` | Stories processed per scheduler tick. |
| `PERSPECTIVE_WATCHLIST` | optional | — | Seed watchlist without the admin UI. Format: `UC…:lang:Label,UC…:lang:Label`. |
| `PERSPECTIVE_ALIASES` | optional | — | Per-token aliases for cross-script matching. Format: `nvidia:एनवीडिया,नवीडिया;modi:मोदी,مودی` (groups split by `;`). |
| `YTDLP_BIN` | optional | `yt-dlp` / `yt-dlp.exe` | Custom yt-dlp binary path. |

## Where things live

| Piece | Location |
|---|---|
| Admin UI | `/admin/perspectives` — watchlist CRUD, run pass, mine Reddit, quota readout |
| API | `POST /api/perspectives/admin` — actions: `watchlist-add/remove/get`, `run-pass`, `mine-reddit` |
| Store | `.data-insights/perspectives.json` (records), `.data-insights/watchlist.json` (admin-edited watchlist), `.data-insights/youtubeQuota.json` (ledger) |
| Modules | `src/lib/perspectives.ts` (store) · `perspectiveDiscover.ts` · `perspectiveCapture.ts` · `perspectiveSynthesis.ts` · `perspectiveTranslate.ts` · `perspectiveReddit.ts` · `perspectivePipeline.ts` · `youtubeQuota.ts` · `watchlistStore.ts` |
| Story page room | `src/components/perspectives/WorldReactions.tsx` |

## How a story gets its room

1. Scheduler tick (or admin "Run pass") picks the top-N impact stories of the last 14 days.
2. **Discovery:** watchlist channels via RSS (free) → per-language YouTube search
   (en/hi/ur/es/ar) → relevance gate prints a match reason per video.
3. **Capture:** commentThreads (or yt-dlp) → bot filter → dedupe → per-video cap →
   moderated at ingest → stance guess.
4. **Synthesis:** one FreeLLMAPI call over the top-25 liked sample (+1 per language
   guarantee) → clusters with shares/summaries + cross-language tensions.
5. **Translation fill:** one `auto:fast` call translates non-English sample comments.
6. The record renders in the story page room with honesty labels throughout.

## Cost & quota

- YouTube API: 10,000 units/day free. Ledger degrades automatically:
  ≥80% → watchlist-only discovery; 100% → API refused (yt-dlp fallback if enabled).
- LLM: 1 synthesis call + 1 translation call per story per cycle (batched, sampled).

## Known operating notes

- **Reddit direct JSON is blocked from datacenter IPs (403).** The miner uses OpenCLI
  browser adapters when enabled (`OPENCLI_SOCIAL` on, adapters installed) and silently
  skips otherwise. The admin panel's "Mine Reddit reactions" reports the skip honestly.
- Curated watchlist defaults (Linus, JerryRig, MrBeast) are placeholders until the
  operator verifies real channel IDs from each channel's URL (`youtube.com/channel/UC…`).
  Wrong IDs are harmless — their feeds just return empty and discovery moves on.
- `x-routed-via` provenance and provider chain are shared with the rest of the site
  (FreeLLMAPI first, keyless local supported).
