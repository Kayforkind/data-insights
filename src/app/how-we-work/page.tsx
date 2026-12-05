import { permanentRedirect } from "next/navigation";

/** Canonical alias pointing readers to the dedicated About & How We Work page. */
export default function HowWeWorkRedirectPage() {
  permanentRedirect("/about#how-we-work");
}
