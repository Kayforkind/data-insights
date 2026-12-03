/**
 * A small area sparkline: daily volume, oldest first.
 *
 * Deliberately axis-free — it exists to show shape, and the numbers it draws
 * are always printed next to it. The last value gets a dot because "where are
 * we now" is the question a reader actually asks.
 */
export function Sparkline({
  values,
  color = "var(--indigo)",
  width = 132,
  height = 34,
  label,
}: {
  values: readonly number[];
  color?: string;
  width?: number;
  height?: number;
  label: string;
}) {
  if (values.length === 0) return null;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const y = (value: number) => height - 3 - (value / max) * (height - 8);
  const line = values.map((value, index) => `${index * step},${y(value)}`).join(" ");
  const area = `0,${height} ${line} ${width},${height}`;
  const lastX = (values.length - 1) * step;
  const lastY = y(values[values.length - 1]);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={`${label}: ${values.join(", ")}`}
    >
      <polygon points={area} fill={color} opacity="0.14" />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lastX} cy={lastY} r="2.4" fill={color} />
      {values.map((value, index) => (
        <circle key={index} cx={index * step} cy={y(value)} r="1.1" fill={color} opacity="0.55">
          <title>{`${value} ${value === 1 ? "story" : "stories"}`}</title>
        </circle>
      ))}
    </svg>
  );
}
