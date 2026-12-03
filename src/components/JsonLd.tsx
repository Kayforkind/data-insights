/**
 * Safe JSON-LD structured-data script injector for SEO & rich results.
 * Escapes `<` to `\u003c` so user/feed strings can never close the `<script>` tag.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
