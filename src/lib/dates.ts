/**
 * Calendar posted dates — never relative "3h ago" wording.
 * en-US so every surface (cards, comments, 5W1H) reads the same.
 */

const DATE: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

const DATETIME: Intl.DateTimeFormatOptions = {
  ...DATE,
  hour: "numeric",
  minute: "2-digit",
};

export function formatPostedDate(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return "—";
  return new Date(ts).toLocaleDateString("en-US", DATE);
}

export function formatPostedAt(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return "—";
  return new Date(ts).toLocaleString("en-US", DATETIME);
}

export function postedDateTimeAttr(ts: number): string {
  if (!Number.isFinite(ts) || ts <= 0) return "";
  return new Date(ts).toISOString();
}
