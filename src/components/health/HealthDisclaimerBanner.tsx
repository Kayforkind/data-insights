export function HealthDisclaimerBanner({
  compact = false,
  wing = "body",
}: {
  compact?: boolean;
  wing?: "body" | "mind" | "all";
}) {
  return (
    <aside
      role="note"
      aria-label="Informational synthesis and non-responsibility disclaimer"
      className={`rounded-md border border-amber-500/40 bg-amber-500/10 text-ink ${
        compact ? "p-3.5 text-xs leading-5" : "p-4 sm:p-5 text-[12.5px] leading-6"
      }`}
    >
      <div className="flex flex-wrap items-start gap-3">
        <span
          aria-hidden
          className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-amber-400/50 bg-amber-500/20 text-xs font-bold text-amber-300"
        >
          !
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-amber-300">
            Informational Internet &amp; Data Synthesis Only · Not Medical Advice · Zero Clinical Liability
          </div>
          <p className="text-ink-soft">
            Navigators Insights is an automated and editorial data analytics engine. Everything in
            this atlas represents our independent synthesis and critical audit of public health
            literature (CDC, NIH/PubMed, peer-reviewed studies) alongside viral YouTube vlogs,
            Shorts, and internet discussions.{" "}
            <strong className="text-ink">
              It is not a medical diagnosis, prescription, or substitute for licensed clinical care.
            </strong>{" "}
            Likelihood bands reflect population-level patterns — never individual medical certainty.
            NavigatorsLab assumes zero clinical or legal responsibility for decisions made from this
            reference. Always consult a qualified physician or licensed professional.
          </p>
          {wing !== "mind" ? (
            <p className="text-[11.5px] font-medium text-red-300/95">
              Urgent Red-Flag Rule: If you experience throat or tongue swelling, trouble breathing,
              chest pain, fainting, spreading hives with dizziness, or high fever after a tick or
              insect bite, seek emergency medical care (call 911 or your local emergency number)
              immediately.
            </p>
          ) : null}
        </div>
      </div>
    </aside>
  );
}
