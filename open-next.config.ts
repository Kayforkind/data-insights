// OpenNext Cloudflare adapter config (docs/CLOUDFLARE-DEPLOYMENT.md).
// The default cache implementation is skipped: our stores live in KV through
// storage.ts's own adapter, and R2 incremental cache can be added at launch
// when ISR lands (P1 backlog item 10).
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({
  // incrementalCache: r2IncrementalCache,  // enable when ISR caching ships
  // queue: dummyQueue,                     // enable with a Queues binding
});
