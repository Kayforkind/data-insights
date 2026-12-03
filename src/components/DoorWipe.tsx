"use client";

/**
 * Room transitions placeholder.
 *
 * Capture-phase click hijacking around `document.startViewTransition` raced with
 * Next.js App Router `<Link>` RSC requests on dynamic Workers routes (causing
 * `net::ERR_ABORTED` prefetch/transition cancels and bounced `/topics/*` clicks).
 * Native Next.js routing now handles all links directly without interception.
 */
export function DoorWipe() {
  return null;
}
