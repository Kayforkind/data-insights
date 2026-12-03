import { readPeople } from "./inspiration/store";

/**
 * Which rooms the public navigation offers.
 *
 * The Hall of Fame was in the main nav with nothing in it — "No one featured
 * yet" behind a permanent link — and the audit's rule is simple: a destination
 * with no content is not a room, it is a promise. Rooms that need content
 * before they count as open are gated here, and the pages themselves stay
 * reachable by URL so nothing 404s.
 *
 * The threshold is seven because that is the point at which a pattern map has
 * something to map; one or two dossiers is a start, not a collection.
 */
export const INSPIRATION_MIN_DOSSIERS = 7;

export interface NavRooms {
  showInspiration: boolean;
  readyDossiers: number;
}

/**
 * Read once per request. A store failure must not take the navigation down —
 * a hidden room is a smaller problem than a header that throws — so any error
 * resolves to "not yet open".
 */
export async function navRooms(): Promise<NavRooms> {
  try {
    const people = await readPeople();
    const readyDossiers = people.filter((person) => person.status === "ready").length;
    return { showInspiration: readyDossiers >= INSPIRATION_MIN_DOSSIERS, readyDossiers };
  } catch {
    return { showInspiration: false, readyDossiers: 0 };
  }
}
