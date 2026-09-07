"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";

/**
 * Walking between rooms (visual plan Phase 0b).
 *
 * The Next/React build installed here does not yet expose the Link
 * `viewTransition` prop or React's <ViewTransition> runtime, so the door-wipe
 * is wired at the app level instead: a capture-phase click listener wraps
 * every same-origin <a> navigation in `document.startViewTransition()`. The
 * update callback resolves when the router commits the new room (pathname
 * change), with a 1s safety timeout so a slow or failed navigation can never
 * freeze rendering mid-transition.
 *
 * The wipe itself lives in globals.css: the old room wipes out right-to-left,
 * the new room wipes in left-to-right, both led by a thin brass door edge,
 * on the --dur-room clock. Browsers without the API navigate exactly as
 * before, and prefers-reduced-motion skips the wrapper entirely.
 */

/** Resolve `fn` once the router has committed the new room (pathname change). */
function useNavigationCommitBridge(onCommit: () => void) {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onCommit();
    // Re-created on every pathname change; onCommit is a stable callback ref.
  }, [pathname, onCommit]);
}

export function DoorWipe() {
  const router = useRouter();
  const commitCallbacks = useRef(new Set<() => void>());

  const notifyCommit = useCallback(() => {
    const pending = commitCallbacks.current;
    commitCallbacks.current = new Set();
    for (const resolve of pending) resolve();
  }, []);

  useNavigationCommitBridge(notifyCommit);

  useEffect(() => {
    if (typeof document.startViewTransition !== "function") return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    let inFlight = false;

    const samePath = (a: string, b: string) => {
      const pathOf = (u: string) => u.split("#")[0].split("?")[0];
      return pathOf(a) === pathOf(b);
    };

    const onClickCapture = (event: MouseEvent) => {
      // Never fight the app: modified clicks, handled events, non-links.
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (inFlight) return; // one door at a time; the router queues the rest

      const target = event.target;
      const hit = target instanceof Element ? target.closest("a[href]") : null;
      if (!hit || !(hit instanceof HTMLAnchorElement)) return;
      const anchor = hit;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const raw = anchor.getAttribute("href") ?? "";
      if (!raw || raw.startsWith("#")) return; // same-document anchors scroll, no room change

      let url: URL;
      try {
        url = new URL(anchor.href);
      } catch {
        return;
      }
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      if (url.origin !== window.location.origin) return;
      // Same room, only a hash/query change → no wipe, let the router scroll.
      if (samePath(url.pathname, window.location.pathname) && !url.hash) return;

      event.preventDefault();
      event.stopPropagation();

      inFlight = true;
      const finish = () => {
        inFlight = false;
      };

      let release: (() => void) | null = null;
      const settled = new Promise<void>((resolve) => {
        release = resolve;
        commitCallbacks.current.add(resolve);
        // Safety valve: a failed/slow navigation must never freeze rendering.
        setTimeout(resolve, 1_000);
      });

      document
        .startViewTransition(async () => {
          router.push(`${url.pathname}${url.search}${url.hash}`);
          await settled;
        })
        .finished.then(finish, finish);
    };

    document.addEventListener("click", onClickCapture, { capture: true });
    return () => {
      document.removeEventListener("click", onClickCapture, { capture: true });
      for (const resolve of commitCallbacks.current) resolve();
      commitCallbacks.current.clear();
    };
  }, [router]);

  return null;
}
