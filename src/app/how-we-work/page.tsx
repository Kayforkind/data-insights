import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Canonical alias pointing readers to the dedicated About & How We Work page. */
export default function HowWeWorkRedirectPage() {
  permanentRedirect("/about#how-we-work");
}
