export function StudyRing({
  value,
  label,
  detail,
}: {
  value: number;
  label: string;
  detail: string;
}) {
  const safe = Math.max(0, Math.min(100, value));
  const circumference = 2 * Math.PI * 42;
  const dash = (safe / 100) * circumference;
  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="5" />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="url(#study-ring-gold)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference - dash}`}
        />
        <defs>
          <linearGradient id="study-ring-gold" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#d6b16a" />
            <stop offset="1" stopColor="#b88b3d" />
          </linearGradient>
        </defs>
      </svg>
      <div className="relative text-center">
        <div className="tnum font-serif-display text-2xl font-semibold text-white">{safe}</div>
        <div className="text-[9px] uppercase tracking-[0.12em] text-white/55">{label}</div>
      </div>
      <span className="sr-only">{detail}</span>
    </div>
  );
}
