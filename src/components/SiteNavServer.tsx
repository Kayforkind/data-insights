import { SiteNav } from "@/components/SiteNav";
import { navRooms } from "@/lib/navRooms";

/**
 * The nav, resolved on the server so the room list reflects what actually
 * exists. Pages import this instead of `SiteNav` directly; the client
 * component keeps the active-state logic it needs `usePathname` for.
 */
export async function SiteNavServer() {
  const { showInspiration } = await navRooms();
  return <SiteNav showInspiration={showInspiration} />;
}
