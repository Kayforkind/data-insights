# Cloudflare Deployment Architecture

> Target: deploy Data Insights to Cloudflare. This note maps every subsystem to the
> Cloudflare runtime, lists what breaks and its fix, and gives the migration order.
> Companion: `docs/PERSPECTIVES-SETUP.md` (env vars).

## 1. The headline decision

The app is a **Next.js App Router project with 20+ JSON-file stores and a long-running
in-process scheduler**. Cloudflare Workers/Pages can run the UI and API routes
(`@opennextjs/cloudflare`), but two things do not survive that runtime as-is:

1. **Filesystem stores** (`fs.readFile` on `.data-insights/*.json`) — no persistent disk.
2. **The in-process scheduler** (`setInterval` in `scheduler.ts`) — Workers are
   request-scoped; timers die between requests.

The architecture below fixes both with Cloudflare-native primitives while keeping the
local dev experience unchanged.

## 2. Subsystem mapping

| Subsystem | Today (local) | On Cloudflare | Notes |
|---|---|---|---|
| Next.js app (pages + API) | `next start` on localhost:3000/16949 | **OpenNext for Cloudflare** (`@opennextjs/cloudflare`) on Workers/Pages | App Router supported; `force-dynamic` routes run as Workers requests |
| JSON stores (stories, ideas, themes, comments, perspectives, watchlist, quota…) | `fs` + tmp/rename | **Cloudflare KV** (read-heavy) or **D1** (relational/append-heavy) | Implement a storage adapter interface; JSON stores become KV keys per collection |
| Story archive (~900 stories, object map) | `.data-insights/stories.json` | KV key per story + an index key, or D1 `stories` table | D1 preferred: archiveQuery does filtering that SQL does well |
| Scheduler loop | `setInterval` in-process | **Cloudflare Queues + Cron Triggers** | Cron fires `/api/refresh`-equivalent handler on a schedule; Queues decouple long work |
| Perspectives pass (discovery→capture→synthesis) | part of scheduler tick | Cron Trigger (daily) + Queue consumer with **subrequest batching** | Workers free plan: 50 subrequests/invocation — one story per invocation |
| Quota ledger | JSON file | **Durable Object** (atomic counter) or KV with read-modify-write | DO is correct: quota needs strict atomicity across concurrent invocations |
| FreeLLMAPI provider chain | local `127.0.0.1:3001` router | **Cloud tunnel `https://freellmapi.trueleast.com`** (auto-selected — already implemented) | Verified: `freellmapiBase()` now detects `CLOUDFLARE`/`CF_PAGES` env |
| yt-dlp / OpenCLI browser workers | spawned child processes | **Not available on Workers** | Move to a tiny VPS/worker box ("agent node") that the cloud calls, or drop (API path primary) |
| Reader comments/likes/reactions | JSON stores | D1 | Simple relational writes with moderation |
| Rate limiting | in-memory tokens | **Durable Objects** or Workers Rate Limiting binding | In-memory state does not survive isolate eviction |
| Image hydration / feed fetch | `fetch` from Node | Same `fetch` from Workers (global subrequest limits apply) | Batch aggressively |
| Community ideas submissions | JSON + moderation | D1 + same moderation modules | Pure functions carry over unchanged |

## 3. The storage adapter (the key refactor)

Create `src/lib/storage.ts` with two implementations behind one interface:

```ts
export interface KVNamespaceLike {
  get(key: string, type?: "text"): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}
export interface CollectionStore<T> {
  read(id: string): Promise<T | null>;
  put(id: string, value: T): Promise<void>;
  all(): Promise<Record<string, T>>;
}
```

- `FileCollectionStore` — the current fs logic, unchanged for local dev.
- `KvCollectionStore` — same operations via KV binding.
- Selection by environment: `typeof process.env.CF_PAGES !== "undefined"`.

Each existing store file (`storyArchive.ts`, `ideaStore.ts`, `comments.ts`,
`perspectives.ts`, `watchlistStore.ts`, …) switches its `readAll/writeAll` internals to
the adapter — the public function signatures (already async) stay identical, so **no
callers change**.

## 4. Scheduler replacement

- **Cron Trigger** (e.g. `*/30 * * * *`) hits a reserved route `/api/scheduler/tick`
  (protected by a shared secret header).
- The tick enqueues **jobs** to a Cloudflare Queue: `briefing`, `enrich`, `ideas`,
  `themes`, `images`, `perspectives`, `reddit`, `inspiration`.
- A **Queue consumer** processes each job; each consumer invocation gets its own
  subrequest budget. The perspectives pass loops one story per invocation and
  re-queues the next — sidestepping the 50-subrequest cap honestly.
- The Command Center reads scheduler health from KV (the heartbeat object the jobs
  already write) instead of process memory.

## 5. What each Cloudflare product costs / when to use it

| Product | Use for | Free tier reality |
|---|---|---|
| Workers (paid $5/mo recommended) | The app itself via OpenNext | Free: 100k req/day, 10ms CPU — too tight for LLM orchestration; Paid: 30s CPU |
| KV | Small collections, config, watchlist, cursors | 100k reads/day, 1k writes/day — enough for stores read-mostly |
| D1 | Story archive, comments, edges, reactions (SQL) | 5M rows read/day free |
| Queues | Scheduler jobs | Paid plan feature ($5 Workers plan includes it) |
| Durable Objects | Quota ledger, rate limiter | Requires paid plan; worth it for atomicity |
| Cron Triggers | The heartbeat | Free included |
| R2 | Story images cache if needed later | 10GB free |

## 6. Cloud Runbook (the migration, in order)

1. ✅ **DONE 2026-09-02 — Refactor storage behind the adapter.** `storage.ts` exposes the
   `DocStore` interface (`fileDocStore` / `kvDocStore` / `memoryKvDocStore`) with cloud
   auto-selection via the OpenNext context; 10 stores migrated with unchanged public
   signatures and a conformance test suite covering all implementations. Local behavior
   unchanged (201/201 tests). On deploy, add the `STORE_KV` KV binding.
2. **Extract job logic from `scheduler.ts`** into callable modules (mostly done —
   `runPerspectivesPass`, `generateIdeasBatch`, `synthesizeThemes`, `runEdgeConfirmPass`,
   etc. are already importable functions).
3. **Add `/api/scheduler/tick`** with secret-header auth + Queue enqueue.
4. **Wrap with `@opennextjs/cloudflare`**, deploy to a staging Workers site.
5. **Set secrets** (`wrangler secret put`): `FREELLMAPI_API_KEY`, `YOUTUBE_API_KEY`,
   `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `KILOCODE_API_KEY`, scheduler secret.
   Note `FREELLMAPI_CLOUD=0` only for hybrid testing against your local router.
6. **Bindings**: KV (stores), D1 (archive/comments), Queues (jobs), DO (quota).
7. **Cron trigger** on; watch Command Center heartbeat via KV.
8. **Agent node** (optional): keep OpenCLI/yt-dlp on your PC or a $4 VPS exposing a
   signed mini-API (`/mine-reddit`, `/ytdlp-metadata`) that Workers calls. Until then,
   the cloud run uses the API-primary paths and reports skips honestly — by design.
9. **Domain + launch**: point the chosen domain (`thesignalhall.com` leading) at the
   Workers site; add `NEXT_PUBLIC_SITE_URL` for canonicals/sitemap.

## 7. Risks & honest limits

- **OpenNext/Cloudflare App Router support** is good but not identical to Node — some
  Node APIs (`node:child_process` — used by opencli.ts — and `node:fs` outside the
  adapter) must be gated behind runtime checks or they throw at build.
- **CPU time**: LLM-heavy passes are I/O-bound (fine), but watch 30s CPU on paid plan
  for the briefing synthesis; keep model payloads sampled (already done).
- **Reddit/OpenCLI on cloud**: direct JSON is 403 from datacenter IPs (verified);
  without the agent node, Reddit mining reports `reddit mining skipped` — the UI already
  renders that honestly.
- **KV write limits**: story archive writes burst on ingest; use D1 for anything
  append-heavy, KV only for read-mostly collections.
- **Windows dev ↔ Workers prod parity**: the storage adapter is the contract; write
  integration tests that run both implementations against a fixture.

## 8. What does NOT change

- All honesty labels, rights rules, moderation, and the whole visual system.
- The provider chain order and provenance (`x-routed-via`).
- The perspectives engine modules — every piece is already pure-or-async and runtime-
  agnostic except its store calls, which the adapter absorbs.
