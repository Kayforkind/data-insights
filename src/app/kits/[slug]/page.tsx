import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Execution Operating Kit (Admin Review) — Navigators Insights",
  description: "Private admin review redirect for Execution Operating Kits.",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ slug: string }> };

export default async function ExecutionKitDetailRedirectPage({ params }: Props) {
  const { slug } = await params;
  redirect(`/admin/kits/${encodeURIComponent(slug)}`);
}
