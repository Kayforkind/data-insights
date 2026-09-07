"use client";

import { formatPostedAt, formatPostedDate, postedDateTimeAttr } from "@/lib/dates";

export function PostedDate({
  at,
  withTime = false,
  className,
}: {
  at: number;
  withTime?: boolean;
  className?: string;
}) {
  const iso = postedDateTimeAttr(at);
  const label = withTime ? formatPostedAt(at) : formatPostedDate(at);
  if (!iso) {
    return <span className={className}>—</span>;
  }
  return (
    <time dateTime={iso} className={className} suppressHydrationWarning>
      {label}
    </time>
  );
}
