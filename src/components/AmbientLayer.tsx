/**
 * The building's ambient shell (visual plan Phase 1 — the shell).
 *
 * Two fixed, pointer-transparent overlays that every room sits under:
 * - the lamp pool: one warm light falling from the top of the room (soft-light
 *   by day, screen at night, intensity via --lamp-strength);
 * - the paper grain: the one texture token laid over every surface (multiply
 *   by day, film-grain screen at night).
 *
 * Purely decorative — aria-hidden, no events, no motion. The content above
 * stays fully interactive.
 */
export function AmbientLayer() {
  return (
    <div aria-hidden className="contents">
      <div className="ambient-lamp" />
      <div className="ambient-grain" />
    </div>
  );
}
