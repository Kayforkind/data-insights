import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

/**
 * Methodology has been consolidated into the dedicated "About Us & How We Work"
 * page at `/about#how-we-work` so readers have one canonical destination.
 */
export default function MethodologyRedirectPage() {
  permanentRedirect("/about#how-we-work");
}
