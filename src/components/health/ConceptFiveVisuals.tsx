import type { ConceptFiveStepIconKind, HealthSectionId } from "@/lib/health/types";

/**
 * Bold flat-editorial vector illustrations matching Concept 5's signature
 * 4-panel illustrated action strip (`#121212` crisp ink outlines + spot color fills).
 */
export function ConceptFiveStepIllustration({ kind }: { kind: ConceptFiveStepIconKind }) {
  return (
    <svg
      viewBox="0 0 88 72"
      aria-hidden
      className="h-14 w-16 shrink-0"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {renderStepArt(kind)}
    </svg>
  );
}

function renderStepArt(kind: ConceptFiveStepIconKind) {
  switch (kind) {
    case "tweezers-up":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Skin line */}
          <path d="M8 58 Q44 52 80 58" stroke="#D97706" strokeWidth="2.5" />
          {/* Tick body */}
          <ellipse cx="48" cy="40" rx="11" ry="13" fill="#8C3B2B" />
          <circle cx="48" cy="39" r="3" fill="#FFFDF5" stroke="none" />
          {/* Tick legs */}
          <path d="M37 36 L30 31 M37 42 L29 43 M59 36 L66 31 M59 42 L67 43" strokeWidth="1.8" />
          {/* Fine tweezers grasping base */}
          <path d="M12 64 L44 45 L46 49 L16 68" fill="#E4E4E7" />
          {/* Emerald upward pull arrow */}
          <path d="M48 22 L48 7 M42 13 L48 7 L54 13" stroke="#10B981" strokeWidth="3" />
        </g>
      );
    case "phone-calendar":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Phone frame */}
          <rect x="14" y="8" width="34" height="56" rx="5" fill="#FFFFFF" />
          <rect x="20" y="18" width="22" height="24" rx="2" fill="#F3F2EC" strokeWidth="1.4" />
          {/* Mini tick viewfinder */}
          <ellipse cx="31" cy="30" rx="5" ry="6" fill="#8C3B2B" strokeWidth="1.4" />
          <circle cx="31" cy="30" r="1.4" fill="#FFFFFF" stroke="none" />
          {/* Calendar card */}
          <rect x="44" y="24" width="32" height="32" rx="4" fill="#FFFFFF" />
          <path d="M44 33 H76" fill="#E11D48" />
          <rect x="44" y="24" width="32" height="9" rx="2" fill="#E11D48" />
          <path d="M53 20 V26 M67 20 V26" strokeWidth="2.4" />
          <text x="60" y="50" textAnchor="middle" fill="#121212" stroke="none" fontSize="13" fontWeight="800" fontFamily="system-ui">
            30d
          </text>
        </g>
      );
    case "clock-meat":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Clock */}
          <circle cx="32" cy="34" r="22" fill="#FFFFFF" />
          <path d="M32 14 A20 20 0 0 1 52 34 L32 34 Z" fill="#F59E0B" stroke="none" />
          <path d="M32 34 L32 18 M32 34 L44 34" strokeWidth="2.4" />
          <circle cx="32" cy="34" r="2.5" fill="#121212" />
          {/* Red meat cut */}
          <path
            d="M46 46 C46 37 64 35 74 42 C82 48 80 61 68 63 C56 65 46 57 46 46 Z"
            fill="#E11D48"
          />
          <circle cx="62" cy="49" r="5" fill="#FFFDF5" strokeWidth="1.6" />
        </g>
      );
    case "boot-spray":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          {/* Hiking boot */}
          <path
            d="M16 16 H36 V38 L52 44 C56 46 58 50 58 56 H14 V16 Z"
            fill="#B45309"
          />
          <rect x="14" y="54" width="44" height="6" rx="2" fill="#121212" />
          <path d="M24 25 H33 M24 32 H33" stroke="#FEF3C7" strokeWidth="2" />
          {/* Permethrin spray mist */}
          <circle cx="66" cy="24" r="3" fill="#2563EB" stroke="none" />
          <path
            d="M54 24 L62 24 M68 18 L78 12 M70 24 L81 24 M68 30 L78 36"
            stroke="#2563EB"
            strokeWidth="2.2"
            strokeDasharray="2 3"
          />
        </g>
      );
    case "water-salt":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 14 H56 L51 58 H31 Z" fill="#FFFFFF" />
          <path d="M29 34 H53 L51 58 H31 Z" fill="#38BDF8" />
          <circle cx="66" cy="24" r="10" fill="#10B981" />
          <path d="M62 24 L65 27 L71 21" stroke="#FFFFFF" strokeWidth="2.4" />
        </g>
      );
    case "sunlight-clock":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="44" cy="36" r="14" fill="#F59E0B" />
          <path d="M44 10 V16 M44 56 V62 M18 36 H24 M64 36 H70 M26 18 L30 22 M58 50 L62 54 M62 18 L58 22 M30 50 L26 54" strokeWidth="2.4" />
        </g>
      );
    case "sleep-airway":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 14 A22 22 0 1 0 64 50 A18 18 0 1 1 50 14 Z" fill="#2563EB" />
          <path d="M18 46 Q28 40 38 46 Q48 52 58 46" stroke="#10B981" strokeWidth="2.8" />
        </g>
      );
    case "oil-bottle":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36 10 H48 V22 L56 32 V58 C56 61 54 62 51 62 H33 C30 62 28 61 28 58 V32 L36 22 Z" fill="#10B981" />
          <rect x="33" y="37" width="18" height="14" rx="2" fill="#FEF3C7" />
          <path d="M64 26 C64 26 72 35 72 41 A8 8 0 0 1 56 41 C56 35 64 26 64 26 Z" fill="#F59E0B" />
        </g>
      );
    case "glass-heat":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="20" y="30" width="48" height="28" rx="4" fill="#E0F2FE" />
          <path d="M32 22 Q35 16 32 10 M44 22 Q47 16 44 10 M56 22 Q59 16 56 10" stroke="#E11D48" strokeWidth="2.4" />
        </g>
      );
    case "water-filter":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="26" y="14" width="36" height="46" rx="6" fill="#E4E4E7" />
          <path d="M44 24 C44 24 54 36 54 43 A10 10 0 0 1 34 43 C34 36 44 24 44 24 Z" fill="#2563EB" />
        </g>
      );
    case "vagus-sigh":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="28" cy="36" r="14" fill="#E0F2FE" />
          <path d="M46 28 Q58 22 72 28 M46 38 Q62 32 76 38 M46 48 Q58 44 70 48" stroke="#10B981" strokeWidth="2.6" />
        </g>
      );
    case "podium-speak":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 36 H66 L60 62 H28 Z" fill="#2563EB" />
          <path d="M36 36 L32 20 M52 36 L56 20" strokeWidth="2.4" />
          <circle cx="31" cy="18" r="3.5" fill="#121212" />
          <circle cx="57" cy="18" r="3.5" fill="#121212" />
        </g>
      );
    case "scarf-team":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="44" cy="22" r="9" fill="#F59E0B" />
          <circle cx="22" cy="30" r="7" fill="#10B981" />
          <circle cx="66" cy="30" r="7" fill="#2563EB" />
          <path d="M12 56 C12 46 32 46 32 56 M30 56 C30 43 58 43 58 56 M56 56 C56 46 76 46 76 56" fill="#FFFFFF" />
        </g>
      );
    case "focus-timer":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="44" cy="38" r="22" fill="#FFFFFF" />
          <path d="M44 16 A22 22 0 1 1 22 38 L44 38 Z" fill="#2563EB" fillOpacity="0.22" stroke="none" />
          <path d="M36 10 H52 M44 10 V16 M44 38 L44 24 M44 38 L55 38" strokeWidth="2.4" />
        </g>
      );
    case "boundary-shield":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M44 10 L68 20 V36 C68 50 56 59 44 64 C32 59 20 50 20 36 V20 Z" fill="#10B981" />
          <path d="M34 37 L41 44 L55 29" stroke="#FFFFFF" strokeWidth="3" />
        </g>
      );
    case "doctor-check":
      return (
        <g stroke="#121212" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="22" y="10" width="44" height="52" rx="5" fill="#FFFFFF" />
          <path d="M44 22 V38 M36 30 H52" stroke="#E11D48" strokeWidth="4" />
          <path d="M31 48 H57 M31 55 H49" stroke="#121212" strokeWidth="2" />
        </g>
      );
  }
}

/**
 * Minimal vector editorial line-art icons for the right half of Concept 5's
 * vibrant 4-color bottom "EXPLORE ALL 8 HEALTH & MIND DESKS" cards.
 */
export function ConceptFiveDeskBannerIcon({ sectionId }: { sectionId: HealthSectionId }) {
  return (
    <svg
      viewBox="0 0 84 68"
      aria-hidden
      className="h-14 w-16 shrink-0"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {sectionId === "symptoms-triage" ? (
        <g stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M44 10 C56 10 64 19 64 31 C64 42 57 48 54 58 H28 C28 49 26 42 26 32 C26 19 34 10 44 10 Z" fill="#FDE68A" />
          <path d="M18 32 H30 L34 22 L39 42 L44 26 L48 34 H66" stroke="#10B981" strokeWidth="2.4" />
        </g>
      ) : sectionId === "nutrition-metabolism" ? (
        <g stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 14 C22 14 34 28 34 38 A12 12 0 0 1 10 38 C10 28 22 14 22 14 Z" fill="#FEF3C7" />
          <rect x="42" y="38" width="8" height="18" fill="#10B981" />
          <rect x="54" y="28" width="8" height="28" fill="#10B981" />
          <rect x="66" y="20" width="8" height="36" fill="#10B981" />
          <path d="M40 30 L56 20 L74 12" stroke="#121212" strokeWidth="2" />
        </g>
      ) : sectionId === "confidence-presence" || sectionId === "leadership-decisions" ? (
        <g stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 34 H64 L58 60 H28 Z" fill="#1E3A8A" />
          <rect x="18" y="28" width="50" height="7" rx="2" fill="#60A5FA" />
          <path d="M35 28 L31 15 M51 28 L55 15" stroke="#121212" strokeWidth="2.2" />
          <circle cx="30" cy="13" r="3.5" fill="#121212" />
          <circle cx="56" cy="13" r="3.5" fill="#121212" />
        </g>
      ) : sectionId === "stress-burnout" || sectionId === "motivation-focus" ? (
        <g stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="10" y="18" width="58" height="32" rx="5" fill="#FFFFFF" />
          <rect x="68" y="27" width="6" height="14" rx="2" fill="#121212" />
          <rect x="14" y="22" width="14" height="24" rx="2" fill="#10B981" stroke="none" />
          <path d="M30 34 H38 L42 24 L47 44 L52 30 L56 34 H64" stroke="#10B981" strokeWidth="2.4" />
        </g>
      ) : sectionId === "sleep-longevity" ? (
        <g stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M46 12 A22 22 0 1 0 62 48 A17 17 0 1 1 46 12 Z" fill="#FEF08A" />
          <circle cx="62" cy="18" r="3" fill="#FFFFFF" />
          <circle cx="70" cy="28" r="2" fill="#FFFFFF" />
        </g>
      ) : (
        <g stroke="#121212" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="44" cy="36" rx="14" ry="18" fill="#7C2D12" />
          <circle cx="44" cy="34" r="4" fill="#FFFFFF" stroke="none" />
          <path d="M30 28 L20 22 M30 36 L18 36 M30 44 L20 50 M58 28 L68 22 M58 36 L70 36 M58 44 L68 50" />
        </g>
      )}
    </svg>
  );
}
