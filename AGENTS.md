<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Learned User Preferences

- Present the site as an assessed original source, not a news aggregator: public UI is desks/topics, not feed names like Hacker News.
- Show real posted calendar dates, not generated relative wording such as "3h ago" or "just now".
- Persist ingested stories and only fetch new or changed items; do not re-download every feed on page load.
- A story pulled once must not appear again as a duplicate card.
- YouTube, Reddit, and Instagram comments and posts are idea-generator and engagement context, not extra river cards; do not scrape those platforms.
- Keep a dark-theme toggle; agents and commenters should have clickable profiles that list their submissions.
- Story images must work across pages: proxy thumbnails and use desk fallbacks instead of broken icons.

## Learned Workspace Facts

- Server ingest runs a few seconds after boot, then every 5 minutes; open pages poll `/api/portal` every 90 seconds. Manual Refresh is capped at once per minute per IP.
- Page loads read the append-only archive at `.data-insights/stories.json` (cap 2000). Only the scheduler and Refresh hit the network, using conditional GETs via `.data-insights/source-cursors.json` (HTTP 304 is success).
- Dedup: story id is source plus a hash of the canonical URL; same-event pieces from different outlets within 7 days (title Jaccard ≥ 0.85) merge onto the earlier card via `alsoOn`.
- Cards show the desk (Software & Dev, AI, and so on), not the intake name. The original outlet is only the outbound "read original" link. Thumbnails go through `/api/img`.
- Do not import Node feed-image helpers into client `SmartImage`; keep URL cleanup in a shared client-safe module.
- Social winners ingest through OpenCLI on scheduler/Refresh only, not on page load. Comments stay off the river and feed the idea engine. Set `OPENCLI_SOCIAL=0` to skip.
- Production automation needs a long-lived Node process and a persistent volume for `.data-insights/`. Serverless hosts will not run the 5-minute loop, durable JSON files, or OpenCLI/Chrome.
- Adding a source means a `SourceId` in `src/lib/types.ts`, a fetcher in `src/lib/ingest.ts`, a `sourceAssessments` row, and a desk default so stories are not dumped into Other.
