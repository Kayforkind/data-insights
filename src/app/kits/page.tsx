import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Execution Operating Kits (Admin Review) — Navigators Insights",
  description: "Private admin review redirect for Execution Operating Kits.",
  robots: { index: false, follow: false },
};

export default function ExecutionKitsRedirectPage() {
  redirect("/admin/kits");
}
