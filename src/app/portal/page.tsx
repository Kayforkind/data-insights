import { redirect } from "next/navigation";

/**
 * The portal river now lives on the homepage. Keep this route as a
 * permanent-feeling redirect so old links, bookmarks, and API consumers
 * of /portal still land in the right place.
 */
export default function PortalPage() {
  redirect("/");
}
