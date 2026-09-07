"use client";

import { STORY_LAYOUTS, type StoryLayoutId } from "@/lib/prefs";

export function LayoutSwitcher({
  value,
  onChange,
}: {
  value: StoryLayoutId;
  onChange: (id: StoryLayoutId) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] uppercase tracking-[0.14em] text-muted">Layout</span>
      <div
        role="radiogroup"
        aria-label="Story layout"
        className="inline-flex rounded-sm border border-rule bg-surface p-0.5"
      >
        {STORY_LAYOUTS.map((option) => {
          const selected = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              title={option.hint}
              onClick={() => onChange(option.id)}
              className={`rounded-sm px-3 py-1.5 text-[12px] font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
                selected ? "bg-navy text-white" : "text-ink-soft hover:text-ink"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
