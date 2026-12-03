import { formatAdsTxt, readAdSenseConfig } from "@/lib/adsense";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = await readAdSenseConfig();
  return new Response(formatAdsTxt(cfg), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
