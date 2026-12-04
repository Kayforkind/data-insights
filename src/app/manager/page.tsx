import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Site Manager — Navigators Insights",
  robots: { index: false, follow: false },
};

export default function ManagerRedirectPage() {
  redirect("/admin/manager");
}
