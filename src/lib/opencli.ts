import { spawn } from "node:child_process";

/**
 * Thin runner for OpenCLI site adapters (Reddit / YouTube / Instagram).
 * One command at a time so we do not open three Chromes on a single ingest tick.
 */

const DEFAULT_TIMEOUT_MS = 90_000;

let queue: Promise<unknown> = Promise.resolve();

export function extractJsonPayload(stdout: string): unknown {
  const start = stdout.search(/[\[{]/);
  if (start < 0) throw new Error("opencli returned no JSON");
  const body = stdout.slice(start).trim();
  try {
    return JSON.parse(body);
  } catch {
    // Some adapters and compatible CLIs emit JSON Lines even when JSON output
    // was requested. Preserve every valid row instead of losing the payload.
    const rows = body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("{") || line.startsWith("["))
      .map((line) => JSON.parse(line));
    if (rows.length > 0) return rows;
    throw new Error("opencli returned malformed JSON");
  }
}

export function asRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter((row): row is Record<string, unknown> => !!row && typeof row === "object");
  }
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    for (const key of ["data", "rows", "items", "results", "posts", "tweets", "videos", "comments", "entries", "searchResults"]) {
      if (Array.isArray(record[key])) return asRows(record[key]);
    }
  }
  return [];
}

function truthyEnv(value: string | undefined): boolean {
  const flag = value?.trim().toLowerCase();
  return flag === "1" || flag === "true" || flag === "yes" || flag === "on";
}

/** True when executing inside a Cloudflare Workers isolate where child_process.spawn is unavailable. */
export function isCloudflareWorkersRuntime(): boolean {
  return (
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined"
  );
}

export function openCliEnabled(): boolean {
  if (isCloudflareWorkersRuntime()) return false;
  const flag = process.env.OPENCLI_SOCIAL?.trim().toLowerCase();
  if (flag === "0" || flag === "false" || flag === "off") return false;
  return true;
}

/**
 * Browser-backed leader research is deliberately opt-in. The general social
 * ingest can use OpenCLI when it is present, but a dossier must never launch
 * or depend on a user's logged-in Chrome session unless the operator explicitly
 * provisions a browser worker.
 */
export function openCliResearchEnabled(): boolean {
  return truthyEnv(process.env.INSPIRATION_BROWSER_RESEARCH) || truthyEnv(process.env.OPENCLI_LEADER_RESEARCH);
}

/** Whether the optional yt-dlp worker may be used for caption retrieval. */
export function ytDlpResearchEnabled(): boolean {
  return truthyEnv(process.env.INSPIRATION_YTDLP);
}

/**
 * Configuration visibility for the leader-research archive and health route.
 * These are booleans only: never expose credentials or local browser paths in
 * a public response.
 */
export function inspirationProviderConfig(): {
  youtubeApi: boolean;
  redditApi: boolean;
  xApi: boolean;
  browserWorker: boolean;
  ytdlpWorker: boolean;
} {
  return {
    youtubeApi: Boolean(process.env.YOUTUBE_API_KEY?.trim()),
    redditApi: Boolean(process.env.REDDIT_CLIENT_ID?.trim() && process.env.REDDIT_CLIENT_SECRET?.trim()),
    xApi: Boolean(
      (process.env.X_API_BEARER_TOKEN || process.env.TWITTER_BEARER_TOKEN || process.env.X_BEARER_TOKEN)?.trim(),
    ),
    browserWorker: openCliResearchEnabled(),
    ytdlpWorker: ytDlpResearchEnabled(),
  };
}

export async function runOpenCli(
  args: string[],
  timeoutMs = Number(process.env.OPENCLI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS,
): Promise<unknown> {
  const run = queue.then(() => runOpenCliUnqueued(args, timeoutMs));
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function runOpenCliUnqueued(args: string[], timeoutMs: number): Promise<unknown> {
  // npm-installed CLIs expose a .cmd shim on Windows. Keeping shell=false
  // matters here: several callers pass user-entered person names as args.
  const executable = process.env.OPENCLI_BIN?.trim() || (process.platform === "win32" ? "opencli.cmd" : "opencli");
  const profile = process.env.OPENCLI_PROFILE?.trim();
  const session = process.env.OPENCLI_SITE_SESSION?.trim();
  const prefix = profile ? ["--profile", profile] : [];
  const suffix = ["-f", "json", "--window", "background", ...(session ? ["--site-session", session] : [])];
  return runJsonCommand(executable, [...prefix, ...args, ...suffix], timeoutMs, "opencli");
}

/** Run an optional local JSON CLI (for example yt-dlp) through the same queue. */
export async function runExternalJson(
  executable: string,
  args: string[],
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<unknown> {
  const run = queue.then(() => runJsonCommand(executable, args, timeoutMs, executable));
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function runJsonCommand(
  executable: string,
  args: string[],
  timeoutMs: number,
  label: string,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    // Windows package managers commonly expose OpenCLI as a .cmd shim. Spawn
    // cmd.exe explicitly rather than relying on shell:true; this keeps the
    // caller's person name in an argument list and avoids interpolating it into
    // a shell command string.
    const isWindowsShim = process.platform === "win32" && /\.cmd$/i.test(executable);
    const command = isWindowsShim ? (process.env.ComSpec || "cmd.exe") : executable;
    const commandArgs = isWindowsShim
      ? ["/d", "/s", "/c", executable, ...args]
      : args;
    const child = spawn(command, commandArgs, { shell: false, windowsHide: true });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`${label} timed out: ${args.join(" ")}`));
    }, timeoutMs);
    child.stdout?.on("data", (chunk: Buffer | string) => {
      stdout += String(chunk);
    });
    child.stderr?.on("data", (chunk: Buffer | string) => {
      stderr += String(chunk);
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 && !stdout.trim()) {
        reject(new Error(stderr.trim() || `${label} exited ${code}`));
        return;
      }
      try {
        resolve(extractJsonPayload(stdout));
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  });
}
