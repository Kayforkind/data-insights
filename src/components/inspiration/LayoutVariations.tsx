"use client";

import { useState } from "react";
import type { PersonDossier } from "@/lib/inspiration/types";
import { LeaderPortrait } from "./LeaderPortrait";

type Props = { name: string; dossier: PersonDossier };

const variants = [
  { id: "editorial", label: "Editorial", note: "Magazine profile" },
  { id: "signals", label: "Signals", note: "Intelligence board" },
  { id: "story", label: "Storyline", note: "Immersive narrative" },
] as const;

export function LayoutVariations({ name, dossier }: Props) {
  const [variant, setVariant] = useState<(typeof variants)[number]["id"]>("editorial");
  return (
    <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-4">
        <div><div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">Review playground</div><h2 className="mt-1 font-serif-display text-3xl font-semibold text-ink">Choose the lens</h2></div>
        <div className="flex gap-2" role="tablist" aria-label="Dossier layouts">
          {variants.map((item) => <button key={item.id} onClick={() => setVariant(item.id)} className={`rounded-full border px-3 py-2 text-left transition ${variant === item.id ? "border-navy bg-navy text-white" : "border-rule bg-surface text-muted hover:border-gold"}`}><span className="block text-[11px] font-semibold uppercase tracking-[0.12em]">{item.label}</span><span className="block text-[10px] opacity-70">{item.note}</span></button>)}
        </div>
      </div>
      {variant === "editorial" ? <Editorial name={name} dossier={dossier} /> : variant === "signals" ? <Signals name={name} dossier={dossier} /> : <Storyline name={name} dossier={dossier} />}
    </section>
  );
}

function Editorial({ name, dossier }: Props) {
  const portrait = name.toLowerCase() === "sam altman" ? "https://commons.wikimedia.org/wiki/Special:FilePath/Sam_Altman_speaking_at_TED.jpg" : undefined;
  return <div className="grid gap-5 lg:grid-cols-[1fr_0.42fr]"><article className="overflow-hidden rounded-md bg-navy-deep text-white"><div className="border-b border-white/15 p-7 sm:p-10"><div className="text-[10px] uppercase tracking-[0.22em] text-gold-soft">A considered profile</div><h3 className="mt-4 max-w-3xl font-serif-display text-4xl leading-[0.98] sm:text-6xl">The bet behind {name}</h3><p className="mt-5 max-w-2xl text-lg leading-8 text-white/70">{dossier.whyInspiring}</p></div><div className="grid gap-0 divide-y divide-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">{[["Built", "Loopt · YC · OpenAI"], ["Tension", "Capability / control"], ["Now", "What happens next"]].map(([label, value]) => <div key={label} className="p-5"><div className="text-[9px] uppercase tracking-[0.15em] text-gold-soft">{label}</div><div className="mt-2 font-serif-display text-xl">{value}</div></div>)}</div></article><aside className="grid gap-5"><LeaderPortrait name={name} src={portrait} credit={name.toLowerCase() === "sam altman" ? "Sam Altman at TED · Wikimedia Commons" : undefined} /><div className="paper-card p-6"><div className="text-[10px] uppercase tracking-[0.18em] text-gold">The thesis</div><p className="mt-4 font-serif-display text-2xl leading-8 text-ink">{dossier.tagline}</p><div className="mt-8 border-t border-rule pt-5 text-[12px] leading-6 text-muted">A profile should leave you with a question, not just a conclusion.</div></div></aside></div>;
}

function Signals({ name, dossier }: Props) {
  return <div className="rounded-md border border-rule bg-surface p-5 sm:p-8"><div className="grid gap-6 lg:grid-cols-[0.5fr_1fr]"><div><div className="text-[10px] uppercase tracking-[0.18em] text-gold">Intelligence view</div><h3 className="mt-3 font-serif-display text-4xl font-semibold text-ink">{name}</h3><p className="mt-3 text-sm leading-6 text-muted">A compact view of the signals, bets, and open questions shaping the subject.</p><div className="mt-8 flex items-end gap-3"><span className="font-serif-display text-6xl text-ink">{dossier.momentumScore}</span><span className="pb-2 text-[10px] uppercase tracking-[0.12em] text-muted">momentum / 100</span></div></div><div className="grid gap-3 sm:grid-cols-2">{dossier.recentSignals.slice(0, 6).map((signal, index) => <div key={index} className="border-l-2 border-gold bg-background p-4"><div className="text-[9px] uppercase tracking-[0.14em] text-muted">Signal 0{index + 1}</div><p className="mt-2 text-[13px] leading-6 text-ink">{signal}</p></div>)}</div></div><div className="mt-7 grid gap-3 border-t border-rule pt-6 sm:grid-cols-3">{dossier.learningForecasts.map((forecast) => <div key={forecast.title} className="rounded-sm bg-indigo/10 p-4"><div className="text-[9px] uppercase tracking-[0.12em] text-indigo">{forecast.horizon}</div><h4 className="mt-2 font-serif-display text-xl text-ink">{forecast.title}</h4><p className="mt-2 text-[12px] leading-5 text-muted">{forecast.forecast}</p></div>)}</div></div>;
}

function Storyline({ name, dossier }: Props) {
  return <div className="relative overflow-hidden rounded-md bg-[#e8dfcf] p-6 text-[#18253a] sm:p-12"><div className="absolute right-5 top-3 font-serif-display text-[180px] leading-none text-[#18253a]/[0.06]">“</div><div className="relative max-w-3xl"><div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9a6c28]">A life in three acts</div><h3 className="mt-4 font-serif-display text-5xl leading-[0.92] sm:text-8xl">{name}</h3><div className="mt-8 grid gap-0 border-y border-[#18253a]/20 md:grid-cols-3">{dossier.story.slice(0, 3).map((chapter, index) => <div key={index} className="border-b border-[#18253a]/20 p-5 last:border-0 md:border-b-0 md:border-r md:last:border-r-0"><div className="font-mono text-xs text-[#9a6c28]">0{index + 1}</div><p className="mt-3 text-sm leading-6">{chapter}</p></div>)}</div><blockquote className="mt-10 max-w-2xl font-serif-display text-3xl leading-tight sm:text-5xl">“{dossier.quotes[0]?.text ?? dossier.tagline}”</blockquote><div className="mt-5 text-[10px] uppercase tracking-[0.15em] text-[#9a6c28]">{dossier.quotes[0]?.context ?? "Public record"}</div></div></div>;
}
