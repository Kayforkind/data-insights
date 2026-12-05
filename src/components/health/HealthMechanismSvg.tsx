import type { HealthAtlasEntry, HealthSvgDiagramKind } from "@/lib/health/types";

function clipSvgText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

function wrapSvgLines(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (candidate.length <= maxChars) {
      cur = candidate;
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(clipSvgText(cur, maxChars));
  }
  return lines.slice(0, maxLines);
}

/**
 * Deterministic, crisp editorial SVG clinical & neurobiological diagrams
 * paired with verified Wikimedia photography on every Health & Mind Atlas page.
 */
export function HealthMechanismSvg({
  kind,
  title,
  entry,
}: {
  kind: HealthSvgDiagramKind;
  title: string;
  entry?: HealthAtlasEntry;
}) {
  return (
    <figure className="overflow-hidden rounded-lg border border-rule bg-[#0b1324] text-white shadow-sm">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
          Clinical Mechanism &amp; Evidence Schematic
        </span>
        <span className="text-[11px] text-white/55">Schematic Diagram · Not Clinical Imaging</span>
      </div>
      <div className="p-4 sm:p-6">
        <svg
          viewBox="0 0 880 340"
          role="img"
          aria-label={`Analytical mechanism diagram for ${title}`}
          className="h-auto w-full"
        >
          <defs>
            <linearGradient id="niBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0f1b33" />
              <stop offset="100%" stopColor="#09101f" />
            </linearGradient>
            <linearGradient id="niGoldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#d4af37" />
              <stop offset="100%" stopColor="#f3d27a" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="880" height="340" rx="10" fill="url(#niBgGrad)" />
          <g stroke="rgba(255,255,255,0.05)" strokeWidth="1">
            <line x1="0" y1="85" x2="880" y2="85" />
            <line x1="0" y1="170" x2="880" y2="170" />
            <line x1="0" y1="255" x2="880" y2="255" />
            <line x1="220" y1="0" x2="220" y2="340" />
            <line x1="440" y1="0" x2="440" y2="340" />
            <line x1="660" y1="0" x2="660" y2="340" />
          </g>
          {renderDiagramBody(kind, entry)}
        </svg>
      </div>
    </figure>
  );
}

function renderDiagramBody(kind: HealthSvgDiagramKind, entry?: HealthAtlasEntry) {
  switch (kind) {
    case "lone-star-tick-id":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.6">
            DORSAL IDENTIFICATION &amp; DELAYED ALPHA-GAL REACTION TIMELINE
          </text>
          {/* Left Panel: Lone Star Tick Dorsal Visual */}
          <rect x="28" y="54" width="248" height="258" rx="8" fill="#13223d" stroke="#ef4444" strokeOpacity="0.55" />
          <text x="152" y="80" fill="#fca5a5" fontSize="12" fontWeight="700" textAnchor="middle">
            LONE STAR TICK (♀ ADULT)
          </text>
          <text x="152" y="96" fill="#94a3b8" fontSize="10.5" textAnchor="middle">
            Amblyomma americanum
          </text>
          {/* Schematic tick legs */}
          <g stroke="#d97706" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M122 150 Q94 134 86 116" />
            <path d="M116 172 Q86 168 78 156" />
            <path d="M118 194 Q88 202 82 220" />
            <path d="M128 214 Q102 232 96 250" />
            <path d="M182 150 Q210 134 218 116" />
            <path d="M188 172 Q218 168 226 156" />
            <path d="M186 194 Q216 202 222 220" />
            <path d="M176 214 Q202 232 208 250" />
          </g>
          {/* Long mouthparts */}
          <polygon points="146,128 158,128 152,108" fill="#b45309" />
          {/* Reddish-brown oval body */}
          <ellipse cx="152" cy="182" rx="40" ry="50" fill="#7c2d12" stroke="#f97316" strokeWidth="2" />
          {/* Iconic White Lone Star dorsal spot */}
          <circle cx="152" cy="176" r="10.5" fill="#ffffff" stroke="#fde68a" strokeWidth="2.5" />
          <line x1="163" y1="176" x2="225" y2="176" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="3,3" />
          <text x="152" y="256" fill="#fef08a" fontSize="11" fontWeight="700" textAnchor="middle">
            Single bright white "star" dot
          </text>
          <text x="152" y="274" fill="#cbd5e1" fontSize="10" textAnchor="middle">
            Long mouthparts · Aggressive hunter
          </text>
          <text x="152" y="292" fill="#fca5a5" fontSize="10" textAnchor="middle">
            Alpha-gal · Heartland · Ehrlichia · STARI
          </text>

          {/* Center Panel: Compare vs Blacklegged Deer Tick */}
          <rect x="296" y="54" width="212" height="258" rx="8" fill="#13223d" stroke="rgba(255,255,255,0.16)" />
          <text x="402" y="80" fill="#cbd5e1" fontSize="12" fontWeight="700" textAnchor="middle">
            COMPARE: DEER TICK
          </text>
          <text x="402" y="96" fill="#94a3b8" fontSize="10.5" textAnchor="middle">
            Ixodes scapularis (Lyme vector)
          </text>
          <g stroke="#334155" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M380 156 Q356 144 352 130" />
            <path d="M376 174 Q352 172 348 164" />
            <path d="M378 192 Q354 198 350 212" />
            <path d="M384 208 Q366 224 362 238" />
            <path d="M424 156 Q448 144 452 130" />
            <path d="M428 174 Q452 172 456 164" />
            <path d="M426 192 Q450 198 454 212" />
            <path d="M420 208 Q438 224 442 238" />
          </g>
          <ellipse cx="402" cy="184" rx="28" ry="38" fill="#9a3412" stroke="#475569" strokeWidth="2" />
          <path d="M380 166 Q402 142 424 166 Q402 182 380 166 Z" fill="#0f172a" />
          <text x="402" y="256" fill="#e2e8f0" fontSize="11" fontWeight="600" textAnchor="middle">
            Solid dark shield · NO white star
          </text>
          <text x="402" y="274" fill="#94a3b8" fontSize="10" textAnchor="middle">
            Smaller (sesame-seed adult)
          </text>
          <text x="402" y="292" fill="#93c5fd" fontSize="10" textAnchor="middle">
            Primary Lyme disease vector
          </text>

          {/* Right Panel: Alpha-Gal Delayed Timeline */}
          <rect x="528" y="54" width="324" height="258" rx="8" fill="#13223d" stroke="#d4af37" strokeOpacity="0.45" />
          <text x="690" y="80" fill="#f3d27a" fontSize="12" fontWeight="700" textAnchor="middle">
            WHY ALPHA-GAL IS MISSED (2–6H DELAY)
          </text>
          <line x1="560" y1="115" x2="560" y2="282" stroke="#d4af37" strokeWidth="2" />
          <circle cx="560" cy="118" r="7" fill="#ef4444" />
          <text x="578" y="116" fill="#ffffff" fontSize="11.5" fontWeight="700">1. Tick Saliva Sensitization (Days–Weeks prior)</text>
          <text x="578" y="132" fill="#94a3b8" fontSize="10">Alpha-gal sugar triggers anti-alpha-gal IgE antibodies.</text>

          <circle cx="560" cy="172" r="7" fill="#f59e0b" />
          <text x="578" y="170" fill="#ffffff" fontSize="11.5" fontWeight="700">2. Mammalian Meat / Dairy Meal (0h)</text>
          <text x="578" y="186" fill="#94a3b8" fontSize="10">Beef, pork, lamb, gelatin, or high-fat dairy digested.</text>

          <circle cx="560" cy="226" r="7" fill="#eab308" />
          <text x="578" y="224" fill="#ffffff" fontSize="11.5" fontWeight="700">3. Delayed Mast-Cell Surge (2–6 Hours Later)</text>
          <text x="578" y="240" fill="#94a3b8" fontSize="10">Often strikes overnight: hives, GI cramps, wheezing.</text>

          <circle cx="560" cy="278" r="7" fill="#dc2626" />
          <text x="578" y="276" fill="#fca5a5" fontSize="11.5" fontWeight="700">4. Emergency Red Flag: Throat Swelling / Fainting</text>
          <text x="578" y="292" fill="#cbd5e1" fontSize="10">Anaphylaxis requires immediate emergency care (911).</text>
        </g>
      );

    case "cortisol-hpa-curve":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            NORMAL DIURNAL CORTISOL RHYTHM VS. COMMON FACIAL PUFFINESS DRIVERS
          </text>
          {/* Left Chart: Diurnal Cortisol Curve */}
          <rect x="28" y="54" width="440" height="256" rx="8" fill="#13223d" stroke="rgba(255,255,255,0.14)" />
          <text x="48" y="80" fill="#e2e8f0" fontSize="12" fontWeight="700">Normal Circadian Cortisol Curve (Peak = 30–45 Min Post-Wake)</text>
          <line x1="68" y1="262" x2="438" y2="262" stroke="#475569" strokeWidth="1.5" />
          <line x1="68" y1="104" x2="68" y2="262" stroke="#475569" strokeWidth="1.5" />
          {/* Normal diurnal wave */}
          <path d="M68 205 Q108 112 132 115 Q195 162 270 212 Q350 242 435 246" fill="none" stroke="#38bdf8" strokeWidth="3.5" />
          {/* Cushing's flat elevated */}
          <path d="M68 128 L435 132" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="6,4" />
          <text x="135" y="106" fill="#38bdf8" fontSize="10.5" fontWeight="600">Healthy Morning CAR Peak</text>
          <text x="295" y="124" fill="#fca5a5" fontSize="10.5" fontWeight="600">Rare Clinical Hypercortisolism (Flat High)</text>
          <text x="72" y="282" fill="#94a3b8" fontSize="10">6 AM</text>
          <text x="180" y="282" fill="#94a3b8" fontSize="10">12 PM</text>
          <text x="295" y="282" fill="#94a3b8" fontSize="10">6 PM</text>
          <text x="405" y="282" fill="#94a3b8" fontSize="10">12 AM</text>
          <text x="48" y="300" fill="#cbd5e1" fontSize="10">High morning cortisol is normal physiology — not sudden facial fat gain.</text>

          {/* Right Panel: Real Puffiness Attribution Bars */}
          <rect x="492" y="54" width="360" height="256" rx="8" fill="#13223d" stroke="#f97316" strokeOpacity="0.45" />
          <text x="512" y="80" fill="#fdba74" fontSize="12" fontWeight="700">Everyday Facial Puffiness: Likely Drivers</text>
          {[
            { label: "Sodium / Alcohol / Fluid Shift", w: 280, pct: "High", c: "#22c55e" },
            { label: "Poor Sleep / Supine Lymph Pooling", w: 245, pct: "High", c: "#38bdf8" },
            { label: "Allergic Rhinitis / Sinus Inflammation", w: 190, pct: "Moderate", c: "#f59e0b" },
            { label: "Medication / Hypothyroid Edema", w: 115, pct: "Clinical", c: "#a855f7" },
            { label: "True Cushing's Syndrome (Moon Facies)", w: 42, pct: "Rare", c: "#ef4444" },
          ].map((b, i) => (
            <g key={b.label} transform={`translate(512, ${104 + i * 40})`}>
              <text x="0" y="0" fill="#e2e8f0" fontSize="10.5" fontWeight="600">{b.label}</text>
              <text x="318" y="0" fill={b.c} fontSize="10.5" fontWeight="700" textAnchor="end">{b.pct}</text>
              <rect x="0" y="8" width="318" height="10" rx="5" fill="#0f172a" />
              <rect x="0" y="8" width={b.w} height="10" rx="5" fill={b.c} />
            </g>
          ))}
        </g>
      );

    case "seed-oil-rct-matrix":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            SEED OIL AUDIT: VIRAL MECHANISM CLAIMS VS. HUMAN RCT OUTCOMES
          </text>
          <rect x="28" y="56" width="398" height="254" rx="8" fill="#13223d" stroke="#ef4444" strokeOpacity="0.45" />
          <text x="48" y="84" fill="#fca5a5" fontSize="12" fontWeight="700">WHERE VIRAL SHORTS CONFLATE TWO VARIABLES</text>
          <rect x="48" y="102" width="358" height="78" rx="6" fill="#1e1b2e" stroke="#ef4444" strokeOpacity="0.35" />
          <text x="64" y="124" fill="#ffffff" fontSize="11.5" fontWeight="700">Ultra-Processed Deep-Fried Foods (Real Risk)</text>
          <text x="64" y="144" fill="#cbd5e1" fontSize="10.5">Repeatedly heated commercial fryers create oxidized aldehydes,</text>
          <text x="64" y="160" fill="#cbd5e1" fontSize="10.5">excess calories, refined starch, and high sodium.</text>
          <rect x="48" y="196" width="358" height="92" rx="6" fill="#0f2922" stroke="#22c55e" strokeOpacity="0.45" />
          <text x="64" y="218" fill="#86efac" fontSize="11.5" fontWeight="700">Unheated / Home-Cooked Liquid Plant Oils (RCT Data)</text>
          <text x="64" y="238" fill="#cbd5e1" fontSize="10.5">Replacing saturated fat with PUFA/MUFA lowers LDL-C &amp; ApoB.</text>
          <text x="64" y="256" fill="#cbd5e1" fontSize="10.5">Meta-analyses of human RCTs show NO rise in CRP or IL-6</text>
          <text x="64" y="272" fill="#cbd5e1" fontSize="10.5">from dietary linoleic acid intake alone.</text>

          <rect x="448" y="56" width="404" height="254" rx="8" fill="#13223d" stroke="#22c55e" strokeOpacity="0.45" />
          <text x="468" y="84" fill="#86efac" fontSize="12" fontWeight="700">PRACTICAL EVIDENCE-BASED OIL HIERARCHY</text>
          {[
            { t: "Tier 1 · Everyday Staples", d: "Extra-Virgin Olive Oil & Avocado Oil (high MUFA + polyphenols)", c: "#22c55e" },
            { t: "Tier 2 · Neutral Home Cooking", d: "High-oleic sunflower / canola oil (fresh, never reused past smoke)", c: "#38bdf8" },
            { t: "Tier 3 · Limit / Context Only", d: "Butter, tallow, coconut oil (raises LDL-C in most people)", c: "#f59e0b" },
            { t: "Tier 4 · Actually Avoid", d: "Re-heated restaurant deep-fryer oils & ultra-processed snacks", c: "#ef4444" },
          ].map((row, idx) => (
            <g key={row.t} transform={`translate(468, ${106 + idx * 48})`}>
              <circle cx="8" cy="10" r="6" fill={row.c} />
              <text x="24" y="13" fill="#ffffff" fontSize="11.5" fontWeight="700">{row.t}</text>
              <text x="24" y="30" fill="#94a3b8" fontSize="10.5">{row.d}</text>
            </g>
          ))}
        </g>
      );

    case "microplastics-exposure":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            MICROPLASTIC INTAKE REDUCTION: HIGHEST-ROI CUTS VS. UNPROVEN DETOX SCAMS
          </text>
          <rect x="28" y="56" width="468" height="254" rx="8" fill="#13223d" stroke="#38bdf8" strokeOpacity="0.45" />
          <text x="48" y="82" fill="#7dd3fc" fontSize="12" fontWeight="700">Evidence-Backed Exposure Reductions (What Actually Lowers Load)</text>
          {[
            { l: "Stop microwaving / heating food in plastic containers", w: 390, c: "#22c55e" },
            { l: "Switch bottled water → filtered tap (RO / carbon) in glass/steel", w: 350, c: "#22c55e" },
            { l: "Avoid nylon / plastic mesh tea bags steeped in boiling water", w: 280, c: "#38bdf8" },
            { l: "Use wood / steel cutting boards + HEPA vacuum indoor dust", w: 230, c: "#38bdf8" },
            { l: "High-fiber diet + hydration (normal GI clearance)", w: 195, c: "#eab308" },
          ].map((b, i) => (
            <g key={b.l} transform={`translate(48, ${104 + i * 40})`}>
              <text x="0" y="0" fill="#e2e8f0" fontSize="10.5" fontWeight="600">{b.l}</text>
              <rect x="0" y="8" width="420" height="9" rx="4.5" fill="#0f172a" />
              <rect x="0" y="8" width={b.w} height="9" rx="4.5" fill={b.c} />
            </g>
          ))}

          <rect x="518" y="56" width="334" height="254" rx="8" fill="#13223d" stroke="#ef4444" strokeOpacity="0.5" />
          <text x="538" y="82" fill="#fca5a5" fontSize="12" fontWeight="700">ZERO CLINICAL PROOF (AVOID PAYING)</text>
          <text x="538" y="114" fill="#ffffff" fontSize="11.5" fontWeight="700">✗ $1,500–$10,000 "Blood-Washing" Clinics</text>
          <text x="538" y="132" fill="#94a3b8" fontSize="10.5">Therapeutic plasma apheresis has NO proven</text>
          <text x="538" y="148" fill="#94a3b8" fontSize="10.5">RCT outcome for microplastic clearance — and</text>
          <text x="538" y="164" fill="#94a3b8" fontSize="10.5">uses plastic IV tubing itself.</text>

          <text x="538" y="204" fill="#ffffff" fontSize="11.5" fontWeight="700">✗ "Nanoplastic Chelation" Gummies / Drops</text>
          <text x="538" y="222" fill="#94a3b8" fontSize="10.5">No oral binder has demonstrated human blood</text>
          <text x="538" y="238" fill="#94a3b8" fontSize="10.5">or arterial plaque microplastic removal.</text>

          <rect x="538" y="258" width="294" height="36" rx="5" fill="#1e293b" />
          <text x="685" y="280" fill="#fde68a" fontSize="10.5" fontWeight="700" textAnchor="middle">
            Rule: Cut heat + plastic first (Free &amp; Proven)
          </text>
        </g>
      );

    case "airway-sleep-apnea":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            NOCTURNAL AIRWAY SAFETY: NASAL BREATHING BENEFITS VS. MOUTH-TAPING HAZARDS
          </text>
          <rect x="28" y="56" width="402" height="254" rx="8" fill="#13223d" stroke="#22c55e" strokeOpacity="0.45" />
          <text x="48" y="82" fill="#86efac" fontSize="12" fontWeight="700">OPEN NASAL AIRWAY (PHYSIOLOGICAL GOAL)</text>
          <text x="48" y="112" fill="#e2e8f0" fontSize="11">• Nasal mucosa warms, humidifies &amp; filters inhaled air</text>
          <text x="48" y="138" fill="#e2e8f0" fontSize="11">• Paranasal sinuses release endogenous Nitric Oxide (NO)</text>
          <text x="48" y="164" fill="#e2e8f0" fontSize="11">• Safe interventions: saline rinse, nasal strips, allergy control,</text>
          <text x="58" y="182" fill="#cbd5e1" fontSize="10.5">side-sleeping, ENT evaluation of deviated septum</text>
          <rect x="48" y="206" width="362" height="82" rx="6" fill="#0f2922" stroke="#38bdf8" strokeOpacity="0.4" />
          <text x="64" y="230" fill="#7dd3fc" fontSize="11.5" fontWeight="700">Magnesium Evidence Tier (Glycinate / Citrate)</text>
          <text x="64" y="248" fill="#cbd5e1" fontSize="10.5">Helpful if deficient (mild sleep latency &amp; relaxation aid).</text>
          <text x="64" y="266" fill="#cbd5e1" fontSize="10.5">Does NOT treat airway collapse or clinical insomnia alone.</text>

          <rect x="452" y="56" width="400" height="254" rx="8" fill="#13223d" stroke="#ef4444" strokeOpacity="0.55" />
          <text x="472" y="82" fill="#fca5a5" fontSize="12" fontWeight="700">DANGER ZONE: TAPING OVER UNSCREENED OBSTRUCTION</text>
          <text x="472" y="112" fill="#ffffff" fontSize="11" fontWeight="700">If nasal passage swells or throat collapses at 2 AM:</text>
          <text x="472" y="138" fill="#fca5a5" fontSize="11">1. Sealed lips block emergency oral rescue breathing</text>
          <text x="472" y="164" fill="#fca5a5" fontSize="11">2. Oxygen desaturation (SpO₂ drop) &amp; adrenaline spikes</text>
          <text x="472" y="190" fill="#fca5a5" fontSize="11">3. Aspiration hazard if reflux / vomiting occurs</text>
          <rect x="472" y="216" width="360" height="72" rx="6" fill="#2a1215" stroke="#ef4444" strokeOpacity="0.5" />
          <text x="488" y="240" fill="#fef08a" fontSize="11.5" fontWeight="700">Screen STOP-BANG First (Before Any Hack)</text>
          <text x="488" y="258" fill="#e2e8f0" fontSize="10.5">Loud snoring, witnessed gasping, morning headache, or</text>
          <text x="488" y="274" fill="#e2e8f0" fontSize="10.5">daytime sleepiness → ask a doctor for a sleep study.</text>
        </g>
      );

    case "amygdala-pfc-sigh":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            HIGH-STAKES CONFIDENCE CIRCUIT: SHIFTING FROM AMYGDALA THREAT TO PFC CONTROL
          </text>
          {/* Flow boxes */}
          <rect x="28" y="76" width="184" height="118" rx="8" fill="#2a1215" stroke="#ef4444" strokeOpacity="0.6" />
          <text x="120" y="104" fill="#fca5a5" fontSize="11.5" fontWeight="700" textAnchor="middle">1. SOCIAL THREAT SPIKE</text>
          <text x="120" y="126" fill="#e2e8f0" fontSize="10.5" textAnchor="middle">Boardroom / Stage Scrutiny</text>
          <text x="120" y="146" fill="#cbd5e1" fontSize="10" textAnchor="middle">Amygdala fires HPA axis →</text>
          <text x="120" y="164" fill="#cbd5e1" fontSize="10" textAnchor="middle">Heart races, voice speeds up,</text>
          <text x="120" y="180" fill="#cbd5e1" fontSize="10" textAnchor="middle">working memory narrows.</text>

          <path d="M216 135 L248 135" stroke="#d4af37" strokeWidth="2.5" />
          <polygon points="246,129 258,135 246,141" fill="#d4af37" />

          <rect x="262" y="76" width="280" height="118" rx="8" fill="#13223d" stroke="#d4af37" strokeOpacity="0.7" />
          <text x="402" y="104" fill="#f3d27a" fontSize="11.5" fontWeight="700" textAnchor="middle">2. REAL-TIME VAGAL BRAKE (10 SECONDS)</text>
          <text x="402" y="128" fill="#ffffff" fontSize="10.5" fontWeight="600" textAnchor="middle">Double Nasal Inhale + Long Slow Exhale</text>
          <text x="402" y="148" fill="#cbd5e1" fontSize="10" textAnchor="middle">Offloads CO₂, slows SA-node heart rate via vagus</text>
          <text x="402" y="166" fill="#cbd5e1" fontSize="10" textAnchor="middle">nerve (respiratory sinus arrhythmia) + 1.5s vocal pause.</text>

          <path d="M546 135 L578 135" stroke="#22c55e" strokeWidth="2.5" />
          <polygon points="576,129 588,135 576,141" fill="#22c55e" />

          <rect x="592" y="76" width="260" height="118" rx="8" fill="#0f2922" stroke="#22c55e" strokeOpacity="0.6" />
          <text x="722" y="104" fill="#86efac" fontSize="11.5" fontWeight="700" textAnchor="middle">3. EXECUTIVE PFC PRESENCE</text>
          <text x="722" y="126" fill="#e2e8f0" fontSize="10.5" textAnchor="middle">Prefrontal Cortex Back Online</text>
          <text x="722" y="146" fill="#cbd5e1" fontSize="10" textAnchor="middle">Measured 130 WPM cadence,</text>
          <text x="722" y="164" fill="#cbd5e1" fontSize="10" textAnchor="middle">clear 3-point framing, calm</text>
          <text x="722" y="180" fill="#cbd5e1" fontSize="10" textAnchor="middle">answers to tough pushback.</text>

          {/* Bottom Comparison */}
          <rect x="28" y="218" width="824" height="92" rx="8" fill="#13223d" stroke="rgba(255,255,255,0.14)" />
          <text x="48" y="244" fill="#fca5a5" fontSize="11.5" fontWeight="700">✗ Viral "Alpha" Myth: Fake power poses &amp; dominance stares fail replication trials and raise self-monitoring anxiety.</text>
          <text x="48" y="270" fill="#86efac" fontSize="11.5" fontWeight="700">✓ Evidence Loop: Graded micro-exposure + prepared first 20 seconds + somatic vagal down-regulation builds durable self-efficacy.</text>
          <text x="48" y="294" fill="#94a3b8" fontSize="10.5">Confidence follows repeated competence evidence under manageable stress — never fake bravado.</text>
        </g>
      );

    case "scarf-leadership":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            ORGANIZATIONAL NEUROSCIENCE: THE SCARF LEADERSHIP THREAT-TO-TRUST MATRIX
          </text>
          {[
            { k: "S", name: "STATUS", threat: "Public blame / micromanaging", trust: "Specific credit & skill respect", c: "#d97706" },
            { k: "C", name: "CERTAINTY", threat: "Shifting goals / silent ambiguity", trust: "Explicit priorities & decision criteria", c: "#38bdf8" },
            { k: "A", name: "AUTONOMY", threat: "Rigid task dictation", trust: "Define outcome, delegate method", c: "#22c55e" },
            { k: "R", name: "RELATEDNESS", threat: "In-group cliques / cold distance", trust: "Psychological safety & 1:1 listening", c: "#a855f7" },
            { k: "F", name: "FAIRNESS", threat: "Opaque pay / uneven workloads", trust: "Transparent trade-offs & equity", c: "#f43f5e" },
          ].map((d, i) => (
            <g key={d.k} transform={`translate(${28 + i * 168}, 64)`}>
              <rect x="0" y="0" width="154" height="244" rx="8" fill="#13223d" stroke={d.c} strokeOpacity="0.55" />
              <circle cx="77" cy="34" r="18" fill={d.c} fillOpacity="0.2" stroke={d.c} strokeWidth="2" />
              <text x="77" y="40" fill="#ffffff" fontSize="16" fontWeight="800" textAnchor="middle">{d.k}</text>
              <text x="77" y="70" fill={d.c} fontSize="11.5" fontWeight="700" textAnchor="middle">{d.name}</text>
              <line x1="16" y1="84" x2="138" y2="84" stroke="rgba(255,255,255,0.12)" />
              <text x="14" y="106" fill="#fca5a5" fontSize="9.5" fontWeight="700">AMYGDALA THREAT</text>
              <text x="14" y="124" fill="#cbd5e1" fontSize="9.5">{d.threat.slice(0, 22)}</text>
              <text x="14" y="138" fill="#cbd5e1" fontSize="9.5">{d.threat.slice(22)}</text>
              <line x1="16" y1="158" x2="138" y2="158" stroke="rgba(255,255,255,0.12)" />
              <text x="14" y="180" fill="#86efac" fontSize="9.5" fontWeight="700">LEADER ACTION</text>
              <text x="14" y="198" fill="#e2e8f0" fontSize="9.5">{d.trust.slice(0, 22)}</text>
              <text x="14" y="212" fill="#e2e8f0" fontSize="9.5">{d.trust.slice(22)}</text>
            </g>
          ))}
        </g>
      );

    case "ultradian-dopamine":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            90-MINUTE ULTRADIAN FOCUS BLOCKS &amp; DOPAMINE MOTIVATION BASELINE
          </text>
          <rect x="28" y="56" width="824" height="254" rx="8" fill="#13223d" stroke="#38bdf8" strokeOpacity="0.4" />
          <line x1="66" y1="240" x2="822" y2="240" stroke="#475569" strokeWidth="1.5" />
          <line x1="66" y1="92" x2="66" y2="240" stroke="#475569" strokeWidth="1.5" />
          {/* Steady baseline */}
          <line x1="66" y1="166" x2="822" y2="166" stroke="#22c55e" strokeWidth="1.5" strokeDasharray="5,5" />
          <text x="76" y="158" fill="#86efac" fontSize="10" fontWeight="600">Sustainable Tonic Motivation Baseline</text>
          {/* Ultradian waves */}
          <path d="M66 196 Q150 96 250 108 Q315 125 340 210 Q375 225 410 198 Q500 104 600 116 Q670 135 700 212 Q745 228 818 186" fill="none" stroke="#38bdf8" strokeWidth="3.5" />
          {/* Scroll spike/crash */}
          <path d="M66 185 L100 94 L128 228 L160 102 L192 232 L224 114 L256 234" fill="none" stroke="#ef4444" strokeWidth="2" strokeOpacity="0.8" />
          <text x="200" y="96" fill="#7dd3fc" fontSize="11" fontWeight="700" textAnchor="middle">90-Min Deep Block #1</text>
          <text x="375" y="232" fill="#fde68a" fontSize="10.5" fontWeight="700" textAnchor="middle">15–20m NSDR / Walk</text>
          <text x="550" y="102" fill="#7dd3fc" fontSize="11" fontWeight="700" textAnchor="middle">90-Min Deep Block #2</text>
          <text x="172" y="264" fill="#fca5a5" fontSize="10.5" fontWeight="600">Red zig-zag: Cheap algorithmic scroll spikes cause below-baseline motivation crashes.</text>
          <text x="172" y="286" fill="#cbd5e1" fontSize="10.5">Blue wave: Single-tasking + visual narrowing + scheduled rest preserves prefrontal glucose &amp; drive.</text>
        </g>
      );

    case "burnout-allostatic":
      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="13" fontWeight="700" letterSpacing="1.5">
            ALLOSTATIC LOAD: ORDINARY TIREDNESS VS. STRUCTURAL OCCUPATIONAL BURNOUT
          </text>
          <rect x="28" y="56" width="398" height="254" rx="8" fill="#13223d" stroke="#0d9488" strokeOpacity="0.55" />
          <text x="48" y="84" fill="#5eead4" fontSize="12" fontWeight="700">ACUTE STRESS / TIREDNESS (REVERSES IN 48H)</text>
          <text x="48" y="114" fill="#e2e8f0" fontSize="11">• Restored meaningfully by 1–2 nights of full sleep</text>
          <text x="48" y="140" fill="#e2e8f0" fontSize="11">• Interest, humor &amp; empathy bounce back on weekends</text>
          <text x="48" y="166" fill="#e2e8f0" fontSize="11">• Driven by a short sprint with a visible finish line</text>
          <rect x="48" y="198" width="358" height="90" rx="6" fill="#0f2922" stroke="#14b8a6" strokeOpacity="0.4" />
          <text x="64" y="222" fill="#99f6e4" fontSize="11" fontWeight="700">Recovery Lever: Sleep Debt + Aerobic Decompression</text>
          <text x="64" y="244" fill="#cbd5e1" fontSize="10.5">Short recovery windows work because prefrontal executive</text>
          <text x="64" y="262" fill="#cbd5e1" fontSize="10.5">reserves and baseline autonomy remain intact.</text>

          <rect x="448" y="56" width="404" height="254" rx="8" fill="#13223d" stroke="#ef4444" strokeOpacity="0.55" />
          <text x="468" y="84" fill="#fca5a5" fontSize="12" fontWeight="700">ALLOSTATIC BURNOUT (NEEDS STRUCTURAL CHANGE)</text>
          <text x="468" y="114" fill="#ffffff" fontSize="11">• Exhaustion persists even after a full weekend off</text>
          <text x="468" y="140" fill="#ffffff" fontSize="11">• Cynicism, detachment &amp; plummeting efficacy (Maslach triad)</text>
          <text x="468" y="166" fill="#ffffff" fontSize="11">• Chronic HPA strain impairs PFC memory &amp; heightens amygdala</text>
          <rect x="468" y="198" width="364" height="90" rx="6" fill="#2a1215" stroke="#ef4444" strokeOpacity="0.5" />
          <text x="484" y="222" fill="#fef08a" fontSize="11" fontWeight="700">Why "Bubble Bath" Wellness Vlogs Fail:</text>
          <text x="484" y="244" fill="#e2e8f0" fontSize="10.5">Must repair BOTH load &amp; control (workload cap, boundaries,</text>
          <text x="484" y="262" fill="#e2e8f0" fontSize="10.5">autonomy) + screen with a clinician for clinical depression.</text>
        </g>
      );

    case "dynamic-evidence-schematic":
    default: {
      const claims = entry?.viralAudit.claims ?? [];
      const totalClaims = Math.max(1, claims.length);
      const supportedCount = claims.filter((c) => c.verdict === "Supported").length;
      const overhypedCount = claims.filter((c) => c.verdict === "Nuanced / Overhyped").length;
      const mythCount = claims.filter(
        (c) => c.verdict === "Unproven Marketing" || c.verdict === "Dangerous Myth",
      ).length;

      const supW = Math.round((supportedCount / totalClaims) * 236);
      const ovW = Math.round((overhypedCount / totalClaims) * 236);
      const mythW = Math.max(0, 236 - supW - ovW);

      const bands = entry?.likelihoodMatrix.bands;
      const b0 = bands?.[0]?.label ?? "Primary Everyday Driver";
      const b1 = bands?.[1]?.label ?? "Contextual Secondary Factor";
      const b2 = bands?.[2]?.label ?? "Urgent Clinical Red Flag";

      const timelineLines = wrapSvgLines(
        entry?.hopeAndOutlook?.realisticTimeline ??
          "Consistent foundational steps build measurable progress over weeks.",
        36,
        3,
      );
      const topWorked = wrapSvgLines(
        claims.find((c) => c.verdict === "Supported")?.claim ??
          entry?.protocols.preventionAndRemediation[0]?.title ??
          "Evidence-backed clinical anchor",
        35,
        2,
      );
      const topMyth = wrapSvgLines(
        claims.find((c) => c.verdict === "Dangerous Myth" || c.verdict === "Unproven Marketing")
          ?.claim ??
          entry?.protocols.whatToAvoid[0]?.mythAction ??
          "Unproven viral shortcut",
        35,
        2,
      );
      const redFlagLines = wrapSvgLines(
        entry?.protocols.consultDoctorWhen[0] ?? "Consult a licensed physician for persistent symptoms.",
        36,
        2,
      );
      const heading = clipSvgText(
        (entry?.consumerHeadline || entry?.title || "CLINICAL MECHANISM & EVIDENCE MATRIX").toUpperCase(),
        72,
      );

      return (
        <g fontFamily="system-ui, -apple-system, sans-serif">
          <text x="28" y="34" fill="#f3d27a" fontSize="12.5" fontWeight="700" letterSpacing="1.2">
            {heading}
          </text>

          {/* Panel 1: Differential Mechanism Drivers */}
          <rect x="28" y="54" width="262" height="258" rx="8" fill="#13223d" stroke="#38bdf8" strokeOpacity="0.5" />
          <text x="44" y="78" fill="#7dd3fc" fontSize="11.5" fontWeight="700">
            01 · LIKELIHOOD DRIVERS
          </text>

          <rect x="44" y="94" width="230" height="58" rx="6" fill="#0f2922" stroke="#10b981" strokeOpacity="0.5" />
          <text x="54" y="112" fill="#6ee7b7" fontSize="9.5" fontWeight="700">MORE LIKELY · PRIMARY</text>
          {wrapSvgLines(b0, 32, 2).map((line, i) => (
            <text key={`b0-${i}`} x="54" y={128 + i * 14} fill="#e2e8f0" fontSize="10">
              {line}
            </text>
          ))}

          <rect x="44" y="164" width="230" height="58" rx="6" fill="#231f14" stroke="#f59e0b" strokeOpacity="0.5" />
          <text x="54" y="182" fill="#fcd34d" fontSize="9.5" fontWeight="700">CONTEXTUAL · MODIFIABLE</text>
          {wrapSvgLines(b1, 32, 2).map((line, i) => (
            <text key={`b1-${i}`} x="54" y={198 + i * 14} fill="#e2e8f0" fontSize="10">
              {line}
            </text>
          ))}

          <rect x="44" y="234" width="230" height="62" rx="6" fill="#2a1215" stroke="#ef4444" strokeOpacity="0.55" />
          <text x="54" y="252" fill="#fca5a5" fontSize="9.5" fontWeight="700">LESS LIKELY · URGENT CHECK</text>
          {wrapSvgLines(b2, 32, 2).map((line, i) => (
            <text key={`b2-${i}`} x="54" y={268 + i * 14} fill="#e2e8f0" fontSize="10">
              {line}
            </text>
          ))}

          {/* Panel 2: Supported vs Myths Evidence Balance */}
          <rect x="308" y="54" width="268" height="258" rx="8" fill="#13223d" stroke="#d4af37" strokeOpacity="0.5" />
          <text x="324" y="78" fill="#f3d27a" fontSize="11.5" fontWeight="700">
            02 · EVIDENCE BALANCE ({claims.length} CLAIMS)
          </text>

          {/* Proportional segmented bar */}
          <rect x="324" y="94" width="236" height="16" rx="8" fill="#0f172a" />
          {supW > 0 ? <rect x="324" y="94" width={supW} height="16" rx="4" fill="#10b981" /> : null}
          {ovW > 0 ? <rect x={324 + supW} y="94" width={ovW} height="16" fill="#f59e0b" /> : null}
          {mythW > 0 ? <rect x={324 + supW + ovW} y="94" width={mythW} height="16" rx="4" fill="#e11d48" /> : null}

          <text x="324" y="126" fill="#6ee7b7" fontSize="10" fontWeight="700">
            ✓ {supportedCount} Supported
          </text>
          <text x="412" y="126" fill="#fcd34d" fontSize="10" fontWeight="700">
            ~ {overhypedCount} Overhyped
          </text>
          <text x="502" y="126" fill="#fda4af" fontSize="10" fontWeight="700">
            ✕ {mythCount} Myths
          </text>

          <rect x="324" y="142" width="236" height="72" rx="6" fill="#0f2922" stroke="#10b981" strokeOpacity="0.45" />
          <text x="334" y="160" fill="#86efac" fontSize="9.5" fontWeight="700">
            ✓ TOP SUPPORTED ANCHOR
          </text>
          {topWorked.map((line, i) => (
            <text key={`tw-${i}`} x="334" y={178 + i * 15} fill="#e2e8f0" fontSize="10">
              {line}
            </text>
          ))}

          <rect x="324" y="224" width="236" height="72" rx="6" fill="#2a1215" stroke="#ef4444" strokeOpacity="0.45" />
          <text x="334" y="242" fill="#fca5a5" fontSize="9.5" fontWeight="700">
            ✕ TOP MYTH / TRAP TO SKIP
          </text>
          {topMyth.map((line, i) => (
            <text key={`tm-${i}`} x="334" y={260 + i * 15} fill="#e2e8f0" fontSize="10">
              {line}
            </text>
          ))}

          {/* Panel 3: Recovery Outlook & Doctor Escalation */}
          <rect x="594" y="54" width="258" height="258" rx="8" fill="#13223d" stroke="#10b981" strokeOpacity="0.5" />
          <text x="610" y="78" fill="#86efac" fontSize="11.5" fontWeight="700">
            03 · OUTLOOK &amp; CLINICAL GATE
          </text>

          <rect x="610" y="94" width="226" height="96" rx="6" fill="#0f2922" stroke="#22c55e" strokeOpacity="0.4" />
          <text x="620" y="112" fill="#6ee7b7" fontSize="9.5" fontWeight="700">
            REALISTIC RECOVERY TIMELINE
          </text>
          {timelineLines.map((line, i) => (
            <text key={`tl-${i}`} x="620" y={130 + i * 15} fill="#e2e8f0" fontSize="10">
              {line}
            </text>
          ))}

          <rect x="610" y="202" width="226" height="94" rx="6" fill="#2b210d" stroke="#f59e0b" strokeOpacity="0.5" />
          <text x="620" y="220" fill="#fde047" fontSize="9.5" fontWeight="700">
            CONSULT A PHYSICIAN WHEN
          </text>
          {redFlagLines.map((line, i) => (
            <text key={`rf-${i}`} x="620" y={238 + i * 15} fill="#f8fafc" fontSize="10">
              {line}
            </text>
          ))}
          <text x="620" y="282" fill="#94a3b8" fontSize="9.5">
            {entry?.references.length ?? 4} primary peer-reviewed sources below
          </text>
        </g>
      );
    }
  }
}
