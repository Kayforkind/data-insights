"use client";

import { usePathname } from "next/navigation";

/**
 * The footer is rendered once, in the root layout, so every public page gets
 * it without each page remembering to. The operator desks (admin, the staff
 * agent roster) are not public surfaces and should not carry a reader-facing
 * privacy policy.
 */
const OPERATOR_PREFIXES = ["/admin", "/agents"];

export function SiteFooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (OPERATOR_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;
  return <>{children}</>;
}
