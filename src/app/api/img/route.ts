import { isSafeRemoteImageUrl, normalizeImageUrl } from "@/lib/imageUrl";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { getCachedImage, putCachedImage } from "@/lib/imageCache";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 8_000;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function refererFor(url: URL): string {
  const host = url.hostname.replace(/^www\./, "");
  if (host === "pbs.twimg.com" || host === "twimg.com" || host === "twitter.com" || host === "x.com") {
    return "https://twitter.com/";
  }
  return `${url.protocol}//${url.host}/`;
}

/**
 * Same-origin thumbnail proxy. Publisher CDNs often hotlink-block localhost
 * and our referrer; fetching server-side and streaming the bytes is what
 * makes cards show photos instead of broken icons.
 */
export async function GET(req: Request) {
  const limit = takeToken(clientKey(req, "img"), RATE_LIMITS.img);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const raw = new URL(req.url).searchParams.get("u");
  const url = normalizeImageUrl(raw ?? undefined);
  if (!url || !isSafeRemoteImageUrl(url)) {
    return new Response("bad image url", { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return new Response("bad image url", { status: 400 });
  }

  // Disk cache first: publisher CDNs are slow and flaky, and the same
  // thumbnails re-request on every render. Hits never touch the network.
  const cached = await getCachedImage(url);
  if (cached) {
    return new Response(new Uint8Array(cached.bytes), {
      headers: {
        "Content-Type": cached.contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "X-Image-Cache": "hit",
      },
    });
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        "User-Agent": BROWSER_UA,
        Referer: refererFor(parsed),
      },
    });
    if (!res.ok) return new Response("upstream failed", { status: 502 });
    const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ctype && !ctype.startsWith("image/") && !ctype.startsWith("application/octet-stream")) {
      return new Response("not an image", { status: 415 });
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) {
      return new Response("empty or too large", { status: 502 });
    }
    // Cached copy is WebP-transcoded when that wins; the visitor gets the
    // stored (smaller) bytes on this first miss too.
    const stored = await putCachedImage(
      url,
      buf,
      ctype.startsWith("image/") ? ctype.split(";")[0] : "image/jpeg",
    );
    return new Response(new Uint8Array(stored.bytes), {
      headers: {
        "Content-Type": stored.contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        "X-Image-Cache": "miss",
      },
    });
  } catch {
    return new Response("fetch failed", { status: 502 });
  } finally {
    clearTimeout(timer);
  }
}
