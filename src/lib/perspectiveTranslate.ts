import { readPerspective, savePerspective, type PerspectiveRecord } from "./perspectives";
import { chatJSON } from "./enrich";
import { sampleComments } from "./perspectiveSynthesis";

/**
 * Translation fill (plan note 05 item 14): non-English sample comments get a
 * cheap `auto:fast` translation so the story page can render the English line
 * above the original. One LLM call per story, batched — never per comment.
 *
 * Honesty: every translated comment keeps its original text; the UI prints
 * "translated". Failures leave the record untouched (original-only rendering).
 */

const LANG_NAMES: Record<string, string> = {
  ur: "Urdu", hi: "Hindi", ar: "Arabic", zh: "Chinese", es: "Spanish",
  fr: "French", de: "German", ru: "Russian",
};

export function needsTranslation(record: PerspectiveRecord): string[] {
  return sampleComments(record)
    .filter((c) => c.status === "approved" && c.language !== "en" && c.language !== "un" && !c.translated)
    .map((c) => c.id);
}

const SYSTEM_PROMPT = `You translate public comments to English for a news analysis site.
Input: numbered lines "[lang] text". Output strict JSON:
{"translations":[{"id":"<id>","english":"<natural English, same register, ≤60 words>"}]}
Translate only the given ids. Keep tone (sarcasm stays sarcastic). No commentary outside JSON.`;

export async function translatePerspectiveSamples(storyId: string): Promise<{ ok: boolean; translated: number; reason?: string }> {
  const record = await readPerspective(storyId);
  if (!record) return { ok: false, translated: 0, reason: "no perspective record" };
  const ids = needsTranslation(record);
  if (ids.length === 0) return { ok: true, translated: 0 };

  const byId = new Map(record.comments.map((c) => [c.id, c]));
  const lines = ids
    .map((id) => {
      const c = byId.get(id)!;
      const lang = LANG_NAMES[c.language] ?? c.language;
      return `${id} [${lang}] ${c.text.slice(0, 300)}`;
    })
    .join("\n");

  const result = await chatJSON<{ translations?: { id?: string; english?: string }[] }>(
    SYSTEM_PROMPT,
    `Comments:\n${lines}`,
    {
      maxTokens: 800,
      temperature: 0.2,
      validate: (parsed) => Array.isArray(parsed?.translations) && parsed.translations.length > 0,
    },
  );
  if (!result) return { ok: false, translated: 0, reason: "LLM chain unavailable" };

  const valid = new Set(ids);
  const map = new Map<string, string>();
  for (const t of result.data.translations ?? []) {
    const id = String(t.id ?? "");
    const english = typeof t.english === "string" ? t.english.trim().slice(0, 400) : "";
    if (valid.has(id) && english) map.set(id, english);
  }
  if (map.size === 0) return { ok: false, translated: 0, reason: "no valid translations returned" };

  const next: PerspectiveRecord = {
    ...record,
    comments: record.comments.map((c) => (map.has(c.id) ? { ...c, translated: map.get(c.id) } : c)),
    updatedAt: Date.now(),
  };
  await savePerspective(next);
  return { ok: true, translated: map.size };
}
