"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  readStoryLayout,
  writeStoryLayout,
  parseStoryLayout,
  STORY_LAYOUT_KEY,
  type StoryLayoutId,
} from "@/lib/prefs";

const listeners = new Set<() => void>();
let sessionChoice: StoryLayoutId | null = null;

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORY_LAYOUT_KEY || event.key === null) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", onStorage);
  };
}

function clientSnapshot(): StoryLayoutId {
  if (sessionChoice) return sessionChoice;
  const fromQuery = new URLSearchParams(window.location.search).get("layout");
  if (fromQuery) return parseStoryLayout(fromQuery);
  return readStoryLayout();
}

export function useStoryLayout(serverLayout: StoryLayoutId = "edition"): [StoryLayoutId, (id: StoryLayoutId) => void] {
  const layout = useSyncExternalStore(subscribe, clientSnapshot, () => serverLayout);

  const choose = useCallback((id: StoryLayoutId) => {
    sessionChoice = id;
    writeStoryLayout(id);
    const url = new URL(window.location.href);
    url.searchParams.set("layout", id);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    emit();
  }, []);

  return [layout, choose];
}
