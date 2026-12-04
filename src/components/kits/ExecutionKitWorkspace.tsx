"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { computeKitSimulation } from "@/lib/kits/simulation";
import { computeGenericSimulation } from "@/lib/kits/archetypeSimulator";
import type {
  DealModel,
  ExecutionKit,
  GenericModelId,
  GenericSimulatorInput,
  GenericTierId,
  KitBuyerLens,
  ProductionTier,
  SimulatorInput,
} from "@/lib/kits/types";

interface LiveDeltaStory {
  id: string;
  title: string;
  path: string;
  sourceLabel: string;
  publishedIso: string;
  impactScore: number;
}

interface StressTestResult {
  verdict: "GO" | "CAUTION" | "RESTRUCTURE";
  headline: string;
  availableCashUsd: number;
  cashGapUsd: number;
  redFlags: string[];
  recommendedMoves: string[];
}

function fmtUsd(n: number): string {
  const sign = n < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(n)).toLocaleString("en-US")}`;
}

function fmtCrore(pkr: number): string {
  const crore = pkr / 10_000_000;
  return `PKR ${crore.toFixed(2)} Cr`;
}

function trustBadgeClass(tier: string): string {
  if (tier === "verified-multi-source") {
    return "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  }
  if (tier === "contested") {
    return "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
  return "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300";
}

function trustLabel(tier: string): string {
  if (tier === "verified-multi-source") return "Verified Multi-Source";
  if (tier === "contested") return "Contested / Nuanced";
  return "Insider Benchmark";
}

export function ExecutionKitWorkspace({
  kit,
  liveDeltaStories,
  skillMarkdown,
  defaultUnlocked = false,
}: {
  kit: ExecutionKit;
  liveDeltaStories: readonly LiveDeltaStory[];
  skillMarkdown: string;
  defaultUnlocked?: boolean;
}) {
  const [lens, setLens] = useState<KitBuyerLens>("founder");
  // Default unlocked=false shows visitors the Free Proof Layer + Email Unlock;
  // Admin preview passes defaultUnlocked=true so Salar sees the full unlocked $19 kit immediately
  // while keeping the 1-click toggle to inspect the Visitor Gate experience.
  const [unlocked, setUnlocked] = useState(defaultUnlocked);
  const [unlockEmail, setUnlockEmail] = useState("");
  const [unlockName, setUnlockName] = useState("");
  const [unlockStatus, setUnlockStatus] = useState<string | null>(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  // Interactive P&L & Cash-Trough Simulator state (supports Flagship Kit #1 + Archetype Kits)
  const spec = kit.archetypeSpec;
  const [simInput, setSimInput] = useState<SimulatorInput>(kit.simulatorDefaults);
  const sim = useMemo(() => computeKitSimulation(simInput), [simInput]);
  const [genInput, setGenInput] = useState<GenericSimulatorInput>(
    spec?.defaults ?? {
      modelOption: "model-b",
      tierOption: "tier-2",
      volumeUnits: 10,
      unitYieldUsd: 10_000,
      efficiencyOrMixPct: 50,
      receivableDelayDays: 60,
      upfrontBufferOrOffsetUsd: 25_000,
    },
  );
  const genSim = useMemo(
    () => (spec ? computeGenericSimulation(genInput, spec) : null),
    [genInput, spec],
  );

  // Directory category filter & copy feedback
  const [dirFilter, setDirFilter] = useState<string>("All");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Stress-Test My Plan state
  const [availableCashUsd, setAvailableCashUsd] = useState<number>(
    spec?.defaultReserveUsd ?? 180_000,
  );
  const [goalNote, setGoalNote] = useState<string>(
    spec?.defaultGoalNote ??
      "16-episode Karachi thriller targeting diaspora YouTube + MENA Arabic dubbing",
  );
  const [stressBusy, setStressBusy] = useState(false);
  const [stressResult, setStressResult] = useState<StressTestResult | null>(null);
  const [stressError, setStressError] = useState<string | null>(null);

  const downloadQuery = useMemo(() => {
    if (spec) {
      const p = new URLSearchParams({
        model: genInput.modelOption,
        tier: genInput.tierOption,
        units: String(genInput.volumeUnits),
        yield: String(genInput.unitYieldUsd),
        mix: String(genInput.efficiencyOrMixPct),
        delay: String(genInput.receivableDelayDays),
        buffer: String(genInput.upfrontBufferOrOffsetUsd),
      });
      return p.toString();
    }
    const p = new URLSearchParams({
      episodes: String(simInput.episodes),
      tier: simInput.productionTier,
      fx: String(simInput.fxPkrPerUsd),
      views: String(simInput.viewsPerEpMillions),
      diaspora: String(simInput.diasporaViewSharePct),
      deal: simInput.dealModel,
      delay: String(simInput.receivableDelayDays),
      tax: String(simInput.withholdingTaxPct),
      sponsor: String(simInput.brandSponsorshipUsd),
    });
    return p.toString();
  }, [genInput, simInput, spec]);

  const artifactHref = (artifact: string) =>
    `/api/kits/${kit.slug}/download?artifact=${encodeURIComponent(artifact)}&${downloadQuery}`;

  const dirCategories = useMemo(
    () => ["All", ...Array.from(new Set(kit.directory.map((d) => d.category)))],
    [kit.directory],
  );

  const filteredDirectory = useMemo(
    () =>
      dirFilter === "All"
        ? kit.directory
        : kit.directory.filter((d) => d.category === dirFilter),
    [dirFilter, kit.directory],
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockEmail.trim()) return;
    setUnlockBusy(true);
    setUnlockStatus(null);
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: unlockEmail.trim(),
          name: unlockName.trim() || undefined,
          source: `kit:${kit.slug.slice(0, 32)}`,
          marketingConsent: true,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setUnlockStatus(data.error ?? "Please enter a valid email address.");
      } else {
        setUnlocked(true);
        setUnlockStatus("Kit unlocked! Every calculator slider, file download, and stress-test is live.");
        window.dispatchEvent(new CustomEvent("ni:unlocked"));
      }
    } catch {
      setUnlockStatus("Network error while unlocking — please try again.");
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleRunStressTest = async () => {
    setStressBusy(true);
    setStressError(null);
    try {
      const res = await fetch(`/api/kits/${kit.slug}/stress-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          spec
            ? {
                ...genInput,
                availableCashUsd,
                goalNote,
              }
            : {
                ...simInput,
                availableCashUsd,
                goalNote,
              },
        ),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        setStressError(errData.error ?? `HTTP ${res.status}`);
        return;
      }
      const data = (await res.json()) as StressTestResult;
      setStressResult(data);
    } catch {
      setStressError("Could not run stress-test right now.");
    } finally {
      setStressBusy(false);
    }
  };

  // Inline SVG coordinates for the 9-Month Cumulative Cash-Flow Curve
  const activeCashFlow = genSim ? genSim.monthlyCashFlow : sim.monthlyCashFlow;
  const activeNetProfitUsd = genSim ? genSim.netProfitUsd : sim.netProfitUsd;
  const cashCurve = useMemo(() => {
    const vals = [...activeCashFlow.map((m) => m.cumulativeCashUsd), 25_000, -50_000];
    const maxV = Math.max(...vals);
    const minV = Math.min(...vals);
    const span = Math.max(1, maxV - minV);
    const xOf = (m: number) => 42 + ((m - 1) / 8) * 530;
    const yOf = (v: number) => 18 + ((maxV - v) / span) * 144;
    const points = activeCashFlow
      .map((p) => `${xOf(p.month).toFixed(1)},${yOf(p.cumulativeCashUsd).toFixed(1)}`)
      .join(" ");
    return { xOf, yOf, zeroY: yOf(0), points };
  }, [activeCashFlow]);

  const visibleClaims = unlocked ? kit.challengedClaims : kit.challengedClaims.slice(0, 4);

  return (
    <div className="space-y-10">
      {/* Prototype Mode & Value-Stack Control Strip */}
      <section className="rounded-xl border border-gold/40 bg-navy-deep p-5 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-soft">
              <span>${kit.standaloneValueUsd} Standalone Value</span>
              <span aria-hidden>·</span>
              <span className="rounded bg-gold/20 px-2 py-0.5 text-gold">
                ${kit.launchPriceUsd} Launch Kit
              </span>
              <span aria-hidden>·</span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
                Completeness {kit.completenessScore}/100
              </span>
            </div>
            <p className="text-sm text-white/80">
              Switch buyer lenses below to inspect the exact deliverables tailored for Founders, Creators, or AI Developers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setUnlocked((v) => !v)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
                unlocked
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                  : "border-gold/60 bg-gold/15 text-gold-soft hover:bg-gold/25"
              }`}
            >
              {unlocked
                ? "✓ Unlocked $19 Buyer View (Click to Preview Visitor Gate)"
                : "🔒 Visitor Gate View (Click to Unlock $19 Buyer View)"}
            </button>
            {unlocked ? (
              <a
                href={artifactHref("bundle")}
                className="gold-gradient rounded-md px-3.5 py-1.5 text-xs font-semibold text-navy-deep shadow transition hover:brightness-105"
              >
                Download Full 7-Folder ZIP ↓
              </a>
            ) : null}
          </div>
        </div>

        {/* 3 Buyer Persona Switcher */}
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          {(
            [
              {
                id: "founder",
                title: "Founder / Producer Lens",
                sub: "P&L .xlsx, 180-Day Trough, 22 Contacts, 7 Redlines & Stress-Test",
              },
              {
                id: "creator",
                title: "Content Creator Lens",
                sub: "8 Viral Hooks, Broadcast SVG Charts, 6-Act Documentary Script",
              },
              {
                id: "agent",
                title: "AI Agent & Eval Lens",
                sub: "Drop-in SKILL.md, 16 Clean-Room .jsonl Evals & Live API/MCP",
              },
            ] as const
          ).map((tab) => {
            const active = lens === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLens(tab.id)}
                className={`rounded-lg border p-3 text-left transition ${
                  active
                    ? "border-gold bg-white/10 text-white"
                    : "border-white/10 bg-white/[0.03] text-white/70 hover:border-white/30 hover:text-white"
                }`}
              >
                <div className="text-xs font-semibold text-gold-soft">{tab.title}</div>
                <div className="mt-1 text-[11.5px] leading-4 text-white/70">{tab.sub}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* FREE PROOF LAYER 1: Country Structural Reality Matrix */}
      <section className="paper-card p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              Free Proof Layer · Stage 2 Country Structural Matrix
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              {kit.countryProfile.jurisdiction} — Macro &amp; Payment-Rail Reality
            </h2>
          </div>
          <span className="rounded-full border border-rule bg-surface-2 px-3 py-1 text-xs font-medium text-muted">
            {spec?.regionBadgeLabel ?? "World Bank 2025 + SBP + FBR Aligned"}
          </span>
        </div>

        <p className="mt-4 text-sm leading-6 text-ink-soft">{kit.countryProfile.summary}</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kit.countryProfile.metrics.map((m) => (
            <div key={m.label} className="rounded-lg border border-rule bg-surface-2 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                {m.label}
              </div>
              <div className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                {m.value}
              </div>
              <div className="mt-0.5 text-[11px] text-gold">
                {m.source} · {m.year}
              </div>
              <p className="mt-2 text-xs leading-5 text-ink-soft">{m.implication}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">
              Structural Strengths (Exploit)
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs leading-5 text-ink-soft">
              {kit.countryProfile.structuralStrengths.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/[0.06] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-rose-700 dark:text-rose-300">
              Structural Weaknesses (Insulate)
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs leading-5 text-ink-soft">
              {kit.countryProfile.structuralWeaknesses.map((w) => (
                <li key={w}>• {w}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-gold/40 bg-gold/[0.08] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Winning Strategic Alignment
            </h3>
            <ul className="mt-2.5 space-y-2 text-xs leading-5 text-ink-soft">
              {kit.countryProfile.strategicAlignment.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* INTERACTIVE DELIVERABLE 1: Live P&L & 180-Day Working-Capital Cash-Trough Simulator */}
      <section className="paper-card p-6 sm:p-8" id="simulator">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              Deliverable #1 ($25 Value) · Interactive P&amp;L &amp; Working-Capital Model
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              {spec?.simulatorTitle ??
                "Live Drama Budget, Diaspora RPM & 180-Day Cash-Trough Simulator"}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {unlocked ? (
              <a
                href={artifactHref("xlsx")}
                className="gold-gradient rounded-md px-3.5 py-2 text-xs font-semibold text-navy-deep shadow transition hover:brightness-105"
              >
                Download Personalized Formula .xlsx ↓
              </a>
            ) : (
              <button
                type="button"
                onClick={() => document.getElementById("kit-unlock-box")?.scrollIntoView({ behavior: "smooth" })}
                className="rounded-md border border-gold/50 bg-gold/10 px-3.5 py-2 text-xs font-semibold text-gold hover:bg-gold/20"
              >
                Unlock Custom Sliders &amp; Formula .xlsx →
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
          {/* Controls Column */}
          <div className="space-y-4 rounded-lg border border-rule bg-surface-2 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.15em] text-ink">
                Scenario Controls
              </span>
              {!unlocked ? (
                <span className="rounded bg-gold/15 px-2 py-0.5 text-[10.5px] font-semibold text-gold">
                  Preset Mode (Unlock to Customize)
                </span>
              ) : (
                <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Interactive Unlocked
                </span>
              )}
            </div>

            {spec ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-ink">{spec.modelLabel}</span>
                    <select
                      disabled={!unlocked}
                      value={genInput.modelOption}
                      onChange={(e) =>
                        setGenInput((s) => ({
                          ...s,
                          modelOption: e.target.value as GenericModelId,
                        }))
                      }
                      className="mt-1 w-full rounded border border-rule bg-surface px-2.5 py-2 text-xs text-ink disabled:opacity-65"
                    >
                      {spec.models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs">
                    <span className="font-medium text-ink">{spec.tierLabel}</span>
                    <select
                      disabled={!unlocked}
                      value={genInput.tierOption}
                      onChange={(e) =>
                        setGenInput((s) => ({
                          ...s,
                          tierOption: e.target.value as GenericTierId,
                        }))
                      }
                      className="mt-1 w-full rounded border border-rule bg-surface px-2.5 py-2 text-xs text-ink disabled:opacity-65"
                    >
                      {spec.tiers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <SliderField
                  label={spec.sliders.volumeUnits.label}
                  valueDisplay={`${genInput.volumeUnits.toLocaleString("en-US")} ${spec.sliders.volumeUnits.unitSuffix}`}
                  min={spec.sliders.volumeUnits.min}
                  max={spec.sliders.volumeUnits.max}
                  step={spec.sliders.volumeUnits.step}
                  value={genInput.volumeUnits}
                  disabled={!unlocked}
                  onChange={(v) => setGenInput((s) => ({ ...s, volumeUnits: v }))}
                />

                <SliderField
                  label={spec.sliders.unitYieldUsd.label}
                  valueDisplay={`${fmtUsd(genInput.unitYieldUsd)} ${spec.sliders.unitYieldUsd.unitSuffix}`}
                  min={spec.sliders.unitYieldUsd.min}
                  max={spec.sliders.unitYieldUsd.max}
                  step={spec.sliders.unitYieldUsd.step}
                  value={genInput.unitYieldUsd}
                  disabled={!unlocked}
                  onChange={(v) => setGenInput((s) => ({ ...s, unitYieldUsd: v }))}
                />

                <SliderField
                  label={spec.sliders.efficiencyOrMixPct.label}
                  valueDisplay={`${genInput.efficiencyOrMixPct}% (Leakage ${genSim?.effectiveLeakagePct ?? 0}%)`}
                  min={spec.sliders.efficiencyOrMixPct.min}
                  max={spec.sliders.efficiencyOrMixPct.max}
                  step={spec.sliders.efficiencyOrMixPct.step}
                  value={genInput.efficiencyOrMixPct}
                  disabled={!unlocked}
                  onChange={(v) => setGenInput((s) => ({ ...s, efficiencyOrMixPct: v }))}
                />

                <SliderField
                  label={spec.sliders.receivableDelayDays.label}
                  valueDisplay={`${genInput.receivableDelayDays} ${spec.sliders.receivableDelayDays.unitSuffix}`}
                  min={spec.sliders.receivableDelayDays.min}
                  max={spec.sliders.receivableDelayDays.max}
                  step={spec.sliders.receivableDelayDays.step}
                  value={genInput.receivableDelayDays}
                  disabled={!unlocked}
                  onChange={(v) => setGenInput((s) => ({ ...s, receivableDelayDays: v }))}
                />

                <SliderField
                  label={spec.sliders.upfrontBufferOrOffsetUsd.label}
                  valueDisplay={fmtUsd(genInput.upfrontBufferOrOffsetUsd)}
                  min={spec.sliders.upfrontBufferOrOffsetUsd.min}
                  max={spec.sliders.upfrontBufferOrOffsetUsd.max}
                  step={spec.sliders.upfrontBufferOrOffsetUsd.step}
                  value={genInput.upfrontBufferOrOffsetUsd}
                  disabled={!unlocked}
                  onChange={(v) => setGenInput((s) => ({ ...s, upfrontBufferOrOffsetUsd: v }))}
                />
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-ink">Deal Structure</span>
                    <select
                      disabled={!unlocked}
                      value={simInput.dealModel}
                      onChange={(e) =>
                        setSimInput((s) => ({ ...s, dealModel: e.target.value as DealModel }))
                      }
                      className="mt-1 w-full rounded border border-rule bg-surface px-2.5 py-2 text-xs text-ink disabled:opacity-65"
                    >
                      <option value="work-for-hire-tv">Work-for-Hire TV (0% YT)</option>
                      <option value="hybrid-digital-retained">Hybrid Digital-Retained (45% YT)</option>
                      <option value="diaspora-youtube-first">Diaspora YouTube-First (100% YT)</option>
                    </select>
                  </label>

                  <label className="block text-xs">
                    <span className="font-medium text-ink">Production Tier</span>
                    <select
                      disabled={!unlocked}
                      value={simInput.productionTier}
                      onChange={(e) =>
                        setSimInput((s) => ({
                          ...s,
                          productionTier: e.target.value as ProductionTier,
                        }))
                      }
                      className="mt-1 w-full rounded border border-rule bg-surface px-2.5 py-2 text-xs text-ink disabled:opacity-65"
                    >
                      <option value="lean-digital">Lean Digital (PKR 1.75M/ep)</option>
                      <option value="standard-primetime">Standard Prime-Time (PKR 3.2M/ep)</option>
                      <option value="tentpole-a-list">A-List Tentpole (PKR 4.4M/ep)</option>
                    </select>
                  </label>
                </div>

                <SliderField
                  label="Episodes in Serial"
                  valueDisplay={`${simInput.episodes} eps`}
                  min={6}
                  max={60}
                  step={2}
                  value={simInput.episodes}
                  disabled={!unlocked}
                  onChange={(v) => setSimInput((s) => ({ ...s, episodes: v }))}
                />

                <SliderField
                  label="Avg YouTube Views / Episode"
                  valueDisplay={`${simInput.viewsPerEpMillions.toFixed(1)}M views`}
                  min={1}
                  max={35}
                  step={0.5}
                  value={simInput.viewsPerEpMillions}
                  disabled={!unlocked}
                  onChange={(v) => setSimInput((s) => ({ ...s, viewsPerEpMillions: v }))}
                />

                <SliderField
                  label="UK / US / UAE / CA Diaspora View Share"
                  valueDisplay={`${simInput.diasporaViewSharePct}% (Blended $${sim.blendedYoutubeRpmUsd.toFixed(2)} RPM)`}
                  min={5}
                  max={60}
                  step={1}
                  value={simInput.diasporaViewSharePct}
                  disabled={!unlocked}
                  onChange={(v) => setSimInput((s) => ({ ...s, diasporaViewSharePct: v }))}
                />

                <SliderField
                  label="Broadcaster Payment Delay"
                  valueDisplay={`${simInput.receivableDelayDays} days`}
                  min={30}
                  max={210}
                  step={15}
                  value={simInput.receivableDelayDays}
                  disabled={!unlocked}
                  onChange={(v) => setSimInput((s) => ({ ...s, receivableDelayDays: v }))}
                />

                <SliderField
                  label="Upfront Brand Integrations (USD)"
                  valueDisplay={fmtUsd(simInput.brandSponsorshipUsd)}
                  min={0}
                  max={150_000}
                  step={5_000}
                  value={simInput.brandSponsorshipUsd}
                  disabled={!unlocked}
                  onChange={(v) => setSimInput((s) => ({ ...s, brandSponsorshipUsd: v }))}
                />
              </>
            )}
          </div>

          {/* Live Financial Output & Cash-Flow Curve */}
          <div className="space-y-4">
            {spec && genSim ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <KpiTile
                  label={spec.kpiLabels.totalBudget}
                  primary={fmtUsd(genSim.totalBudgetUsd)}
                  secondary={`${fmtUsd(genSim.unitCostUsd)} / ${spec.sliders.volumeUnits.unitSuffix}`}
                />
                <KpiTile
                  label={spec.kpiLabels.grossRevenue}
                  primary={fmtUsd(genSim.grossRevenueUsd)}
                  secondary={`Mix Premium: ${fmtUsd(genSim.revenueLines[1].amountUsd)}`}
                />
                <KpiTile
                  label={spec.kpiLabels.netProfit}
                  primary={fmtUsd(genSim.netProfitUsd)}
                  secondary={`${genSim.netMarginPct}% Net Margin`}
                  tone={genSim.netProfitUsd >= 0 ? "positive" : "danger"}
                />
                <KpiTile
                  label={spec.kpiLabels.peakTrough}
                  primary={fmtUsd(genSim.peakCashTroughUsd)}
                  secondary={`Hits Month ${genSim.peakTroughMonth} · Break-even ${genSim.breakEvenUnits.toLocaleString("en-US")}`}
                  tone="warn"
                />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <KpiTile
                  label="Total Production Budget"
                  primary={fmtUsd(sim.totalBudgetUsd)}
                  secondary={`${fmtCrore(sim.totalBudgetPkr)} (${fmtUsd(sim.costPerEpisodeUsd)}/ep)`}
                />
                <KpiTile
                  label="Projected Gross Revenue"
                  primary={fmtUsd(sim.revenueUsd.totalGross)}
                  secondary={`Diaspora YT: ${fmtUsd(sim.revenueUsd.diasporaYoutube)}`}
                />
                <KpiTile
                  label="Net Producer Profit"
                  primary={fmtUsd(sim.netProfitUsd)}
                  secondary={`${sim.netMarginPct}% Net Margin`}
                  tone={sim.netProfitUsd >= 0 ? "positive" : "danger"}
                />
                <KpiTile
                  label="Peak Cash Trough Needed"
                  primary={fmtUsd(sim.peakCashTroughUsd)}
                  secondary={`Hits Month ${sim.peakTroughMonth} (${fmtCrore(sim.peakCashTroughPkr)})`}
                  tone="warn"
                />
              </div>
            )}

            {/* Revenue Mix Bar */}
            <div className="rounded-lg border border-rule bg-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink">
                <span>9-Month Working-Capital Cash-Flow Curve (USD)</span>
                <span className="font-mono text-[11px] text-muted">
                  Break-even:{" "}
                  {spec && genSim
                    ? `${genSim.breakEvenUnits.toLocaleString("en-US")} ${spec.sliders.volumeUnits.unitSuffix}`
                    : sim.breakEvenViewsPerEpMillions > 0
                      ? `${sim.breakEvenViewsPerEpMillions}M views/ep`
                      : "Covered by broadcast + sponsor fees"}
                </span>
              </div>
              <svg
                viewBox="0 0 600 185"
                className="mt-3 h-44 w-full"
                role="img"
                aria-label="9-month cumulative cash-flow curve"
              >
                <line
                  x1="42"
                  y1={cashCurve.zeroY}
                  x2="572"
                  y2={cashCurve.zeroY}
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeDasharray="4 4"
                />
                <text x="6" y={cashCurve.zeroY + 4} fontSize="10" fill="currentColor" opacity="0.6">
                  $0
                </text>
                <polyline
                  fill="none"
                  stroke={activeNetProfitUsd >= 0 ? "#10b981" : "#ef4444"}
                  strokeWidth="3"
                  points={cashCurve.points}
                />
                {activeCashFlow.map((pt) => {
                  const cx = cashCurve.xOf(pt.month);
                  const cy = cashCurve.yOf(pt.cumulativeCashUsd);
                  return (
                    <g key={pt.month}>
                      <circle
                        cx={cx}
                        cy={cy}
                        r="4"
                        fill={pt.cumulativeCashUsd < 0 ? "#f59e0b" : "#10b981"}
                      />
                      <text
                        x={cx}
                        y="178"
                        textAnchor="middle"
                        fontSize="10"
                        fill="currentColor"
                        opacity="0.65"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
              {spec && genSim ? (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-rule pt-3 text-[11.5px] text-ink-soft sm:grid-cols-5">
                  <div>
                    Core: <strong className="text-ink">{fmtUsd(genSim.revenueLines[0].amountUsd)}</strong>
                  </div>
                  <div>
                    Mix Upside:{" "}
                    <strong className="text-emerald-700 dark:text-emerald-300">
                      {fmtUsd(genSim.revenueLines[1].amountUsd)}
                    </strong>
                  </div>
                  <div>
                    Expansion: <strong className="text-ink">{fmtUsd(genSim.revenueLines[2].amountUsd)}</strong>
                  </div>
                  <div>
                    Offset: <strong className="text-ink">{fmtUsd(genSim.revenueLines[3].amountUsd)}</strong>
                  </div>
                  <div>
                    Leakage ({genSim.effectiveLeakagePct}%):{" "}
                    <strong className="text-rose-600 dark:text-rose-400">
                      -{fmtUsd(genSim.leakageUsd)}
                    </strong>
                  </div>
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-rule pt-3 text-[11.5px] text-ink-soft sm:grid-cols-5">
                  <div>TV Fee: <strong className="text-ink">{fmtUsd(sim.revenueUsd.broadcastFee)}</strong></div>
                  <div>PK YT: <strong className="text-ink">{fmtUsd(sim.revenueUsd.domesticYoutube)}</strong></div>
                  <div>Diaspora YT: <strong className="text-emerald-700 dark:text-emerald-300">{fmtUsd(sim.revenueUsd.diasporaYoutube)}</strong></div>
                  <div>Dubbing: <strong className="text-ink">{fmtUsd(sim.revenueUsd.dubbingAndSyndication)}</strong></div>
                  <div>Tax Leak: <strong className="text-rose-600 dark:text-rose-400">-{fmtUsd(sim.withholdingTaxUsd)}</strong></div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FREE PROOF LAYER 2: Transparent 7-Deliverable Manifest & Unlock Card */}
      <section id="kit-unlock-box" className="rounded-xl border border-gold/40 bg-surface p-6 shadow-md sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              Exact File Manifest · Zero Mystery Before You Unlock
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              What Is Inside Your 7-Part Execution Bundle (${kit.standaloneValueUsd} Value)
            </h2>
            <div className="mt-4 overflow-x-auto rounded-lg border border-rule">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.14em] text-muted">
                    <th className="px-3 py-2.5">File</th>
                    <th className="px-3 py-2.5">Format</th>
                    <th className="px-3 py-2.5">Value</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {kit.manifest.map((item) => (
                    <tr key={item.artifactKey} className="hover:bg-surface-2/60">
                      <td className="px-3 py-2.5">
                        <div className="font-mono text-[11.5px] font-semibold text-ink">
                          {item.filename}
                        </div>
                        <div className="text-[11px] text-muted">{item.summary}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-ink-soft">
                        {item.formatLabel}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-gold">
                        ${item.standaloneValueUsd}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        {unlocked ? (
                          <a
                            href={artifactHref(item.artifactKey)}
                            className="rounded border border-gold/50 bg-gold/10 px-2.5 py-1 text-[11px] font-semibold text-gold hover:bg-gold/20"
                          >
                            Download ↓
                          </a>
                        ) : (
                          <span className="text-[11px] text-muted">Locked</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Unlock / Lead Capture Box */}
          <div className="flex flex-col justify-between rounded-xl border border-gold/45 bg-navy-deep p-6 text-white">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-gold/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-soft">
                Prototype Early Access · Free Unlock
              </div>
              <h3 className="mt-3 font-serif-display text-2xl font-semibold">
                Unlock the Entire ${kit.standaloneValueUsd} Kit Now
              </h3>
              <p className="mt-2 text-xs leading-5 text-white/75">
                Normal retail price is <strong>${kit.launchPriceUsd}</strong> (vs. ${kit.standaloneValueUsd} standalone deliverables). During our Flagship Prototype launch, enter your email to unlock all custom calculator sliders, instant <strong>.xlsx + .zip downloads</strong>, 22 vetted contacts, 7 contract redlines, and live plan stress-testing.
              </p>

              {unlocked ? (
                <div className="mt-5 space-y-3">
                  <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 p-3 text-xs text-emerald-200">
                    {unlockStatus ?? "Full $19 Buyer Experience is active — every file and interactive tool below is unlocked."}
                  </div>
                  <a
                    href={artifactHref("bundle")}
                    className="gold-gradient block w-full rounded-md py-2.5 text-center text-sm font-semibold text-navy-deep shadow transition hover:brightness-105"
                  >
                    Download Complete 7-Folder Kit (.zip) ↓
                  </a>
                  <a
                    href={artifactHref("xlsx")}
                    className="block w-full rounded-md border border-white/25 py-2 text-center text-xs font-semibold text-white transition hover:border-gold hover:text-gold"
                  >
                    Download Personalized Excel Model (.xlsx) ↓
                  </a>
                </div>
              ) : (
                <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-3">
                  <input
                    type="text"
                    placeholder="Your name (optional)"
                    value={unlockName}
                    onChange={(e) => setUnlockName(e.target.value)}
                    className="w-full rounded-md border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:border-gold focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Work or creator email to unlock kit + delta alerts"
                    value={unlockEmail}
                    onChange={(e) => setUnlockEmail(e.target.value)}
                    className="w-full rounded-md border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder:text-white/45 focus:border-gold focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={unlockBusy}
                    className="gold-gradient w-full rounded-md py-2.5 text-sm font-semibold text-navy-deep shadow transition hover:brightness-105 disabled:opacity-60"
                  >
                    {unlockBusy ? "Unlocking Kit…" : "Unlock All 7 Deliverables Free (Prototype) →"}
                  </button>
                  {unlockStatus ? (
                    <p className="text-xs text-amber-300">{unlockStatus}</p>
                  ) : null}
                </form>
              )}
            </div>

            <div className="mt-6 border-t border-white/10 pt-4 text-[11px] leading-5 text-white/60">
              Clean-room synthesis guarantee: zero verbatim transcripts redistributed; every benchmark links directly to primary timestamps &amp; public regulatory records.
            </div>
          </div>
        </div>
      </section>

      {/* FREE PROOF LAYER 3: Open-Internet Challenged Insider Claims */}
      <section className="paper-card p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              Deliverable #4 · Open-Internet Adversarial Challenge Ledger
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
              {kit.challengedClaims.length} Insider Claims Challenged Against the Live Internet
            </h2>
          </div>
          <a
            href={kit.primaryInsiderSource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-indigo underline decoration-gold underline-offset-4 hover:text-gold"
          >
            Primary Anchor: {kit.primaryInsiderSource.channel} ({kit.primaryInsiderSource.durationLabel}) ↗
          </a>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {visibleClaims.map((c) => (
            <article key={c.id} className="rounded-lg border border-rule bg-surface-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                  {c.category}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${trustBadgeClass(c.trustTier)}`}
                >
                  {trustLabel(c.trustTier)}
                </span>
              </div>
              <h3 className="mt-2 font-serif-display text-lg font-semibold leading-snug text-ink">
                {c.headline}
              </h3>
              <p className="mt-2 text-xs leading-5 text-ink-soft">
                <strong className="text-ink">Insider Testimony:</strong> {c.insiderClaim}{" "}
                <a
                  href={c.insiderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-indigo underline"
                >
                  [{c.insiderSourceLabel} ↗]
                </a>
              </p>
              <p className="mt-2 text-xs leading-5 text-ink-soft">
                <strong className="text-ink">Internet Challenge:</strong> {c.internetChallenge}
              </p>
              <p className="mt-2 text-xs leading-5 text-ink-soft">
                <strong className="text-amber-700 dark:text-amber-300">Counter-Evidence / Nuance:</strong>{" "}
                {c.counterEvidence}
              </p>
              <div className="mt-3 rounded border-l-2 border-gold bg-gold/[0.08] px-3 py-2 text-xs text-ink">
                <strong>Operator Move:</strong> {c.actionableTakeaway}
              </div>
            </article>
          ))}
        </div>

        {!unlocked ? (
          <div className="mt-5 rounded-lg border border-dashed border-gold/50 bg-gold/[0.06] p-4 text-center text-xs text-ink-soft">
            Showing 4 of {kit.challengedClaims.length} challenged benchmarks.{" "}
            <button
              type="button"
              onClick={() => setUnlocked(true)}
              className="font-semibold text-gold underline"
            >
              Preview all {kit.challengedClaims.length} claims →
            </button>
          </div>
        ) : null}
      </section>

      {/* LENS-SPECIFIC DEEP EXECUTION SECTIONS */}
      {lens === "founder" ? (
        <>
          {/* Personalized Plan Stress-Tester */}
          <section className="paper-card p-6 sm:p-8" id="stress-test">
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              Deliverable #7 ($15 Value) · Grounded Feasibility Auditor
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              {spec?.stressTestTitle ?? "Stress-Test Your Exact Production Plan"}
            </h2>
            <p className="mt-1.5 text-sm text-ink-soft">
              {spec?.stressTestSubtitle ??
                "Enter your actual working-capital reserve and goal; we test it against the simulator, 150-day receivable trough, and Pakistan tax/contract constraints."}
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-[220px_1fr_auto]">
              <label className="block text-xs">
                <span className="font-semibold text-ink">Available Cash Reserve (USD)</span>
                <input
                  type="number"
                  min={5000}
                  max={5000000}
                  step={5000}
                  value={availableCashUsd}
                  onChange={(e) => setAvailableCashUsd(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-md border border-rule bg-surface-2 px-3 py-2 text-sm font-mono text-ink"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-ink">Your Target Project / Goal</span>
                <input
                  type="text"
                  value={goalNote}
                  onChange={(e) => setGoalNote(e.target.value)}
                  className="mt-1 w-full rounded-md border border-rule bg-surface-2 px-3 py-2 text-sm text-ink"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={stressBusy}
                  onClick={handleRunStressTest}
                  className="gold-gradient w-full rounded-md px-5 py-2.5 text-xs font-semibold text-navy-deep shadow transition hover:brightness-105 disabled:opacity-60"
                >
                  {stressBusy ? "Auditing…" : "Run Grounded Stress-Test →"}
                </button>
              </div>
            </div>

            {stressError ? (
              <p className="mt-3 text-xs text-rose-600">{stressError}</p>
            ) : null}

            {stressResult ? (
              <div className="mt-5 rounded-xl border border-rule bg-surface-2 p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-[0.14em] ${
                      stressResult.verdict === "GO"
                        ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                        : stressResult.verdict === "CAUTION"
                          ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                          : "bg-rose-500/20 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    Verdict: {stressResult.verdict}
                  </span>
                  <h3 className="font-serif-display text-lg font-semibold text-ink">
                    {stressResult.headline}
                  </h3>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-600 dark:text-rose-400">
                      Triggered Structural Red Flags
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ink-soft">
                      {stressResult.redFlags.length === 0 ? (
                        <li>• No fatal working-capital or deal-structure red flags triggered.</li>
                      ) : (
                        stressResult.redFlags.map((f) => <li key={f}>• {f}</li>)
                      )}
                    </ul>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300">
                      Recommended Concrete Restructuring Moves
                    </div>
                    <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ink-soft">
                      {stressResult.recommendedMoves.map((m) => (
                        <li key={m}>• {m}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Deliverable #2: Vetted Directory & Outreach Scripts */}
          <section className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Deliverable #2 ($20 Value) · HTTP-Verified Ecosystem Directory
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  {spec?.directoryHeading ??
                    `${kit.directory.length} Live-Verified Regulators, Broadcasters, Studios & Global Buyers`}
                </h2>
              </div>
              {unlocked ? (
                <a
                  href={artifactHref("directory")}
                  className="rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20"
                >
                  Download Full CSV ↓
                </a>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {dirCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDirFilter(cat)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    dirFilter === cat
                      ? "border-gold bg-gold/15 text-gold"
                      : "border-rule bg-surface-2 text-muted hover:text-ink"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-x-auto rounded-lg border border-rule">
              <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.14em] text-muted">
                    <th className="px-3 py-2.5">Organization</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Role / Deal Type</th>
                    <th className="px-3 py-2.5">Outreach Angle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {(unlocked ? filteredDirectory : filteredDirectory.slice(0, 5)).map((d) => (
                    <tr key={d.id} className="hover:bg-surface-2/50">
                      <td className="px-3 py-2.5">
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-indigo hover:text-gold"
                        >
                          {d.name} ↗
                        </a>
                        <div className="text-[11px] text-muted">{d.cityOrRegion}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-ink-soft">{d.category}</td>
                      <td className="px-3 py-2.5 text-ink-soft">{d.typicalDealOrRole}</td>
                      <td className="px-3 py-2.5 text-ink-soft">{d.outreachAngle}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {unlocked ? (
              <div className="mt-6">
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                  Ready-to-Send Outreach &amp; Pitch Email Scripts
                </h3>
                <div className="mt-3 grid gap-4 lg:grid-cols-3">
                  {kit.outreachTemplates.map((tpl) => (
                    <div key={tpl.id} className="rounded-lg border border-rule bg-surface-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-ink">{tpl.targetType}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(tpl.id, `Subject: ${tpl.subject}\n\n${tpl.body}`)}
                          className="rounded border border-rule px-2 py-0.5 text-[10.5px] font-semibold text-gold hover:border-gold"
                        >
                          {copiedId === tpl.id ? "Copied ✓" : "Copy"}
                        </button>
                      </div>
                      <div className="mt-1.5 text-[11px] font-medium text-muted">
                        Subj: {tpl.subject}
                      </div>
                      <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded bg-surface p-2.5 font-sans text-[11px] leading-4 text-ink-soft">
                        {tpl.body}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          {/* Deliverable #3: Contract Redline Shield + NavigatorsLab Tools Synergy */}
          <section className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Deliverable #3 ($20 Value) · Anti-Trap Deal Shield
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  {kit.contractRedlines.length} Industry Contract Traps &amp; Protective Redline Clauses
                </h2>
              </div>
              {unlocked ? (
                <a
                  href={artifactHref("redlines")}
                  className="rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20"
                >
                  Download All Redlines (.md) ↓
                </a>
              ) : null}
            </div>

            <div className="mt-5 space-y-4">
              {(unlocked ? kit.contractRedlines : kit.contractRedlines.slice(0, 2)).map((r) => (
                <div key={r.id} className="rounded-lg border border-rule bg-surface-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif-display text-lg font-semibold text-ink">
                      {r.trapTitle}
                    </h3>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-rose-500/15 px-2 py-0.5 text-[10.5px] font-bold text-rose-600 dark:text-rose-400">
                        {r.severity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(r.id, `${r.protectiveClauseTitle}\n\n${r.clauseDraft}`)}
                        className="rounded border border-rule px-2 py-0.5 text-[10.5px] font-semibold text-gold hover:border-gold"
                      >
                        {copiedId === r.id ? "Copied ✓" : "Copy Clause"}
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-soft">
                    <strong>How Insiders Get Burned:</strong> {r.howInsidersGetBurned}
                  </p>
                  <blockquote className="mt-3 rounded border-l-2 border-gold bg-surface p-3 font-mono text-[11.5px] leading-5 text-ink">
                    {r.clauseDraft}
                  </blockquote>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                    <span>
                      <strong>Leverage:</strong> {r.negotiationLeverage}
                    </span>
                    {r.navigatorsToolHref ? (
                      <a
                        href={r.navigatorsToolHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-gold underline"
                      >
                        {r.navigatorsToolLabel}
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Deliverable #5: 90-Day Roadmap */}
          <section className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Deliverable #5 ($10 Value) · Sequenced Launch Plan
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  90-Day Production &amp; Monetization Roadmap
                </h2>
              </div>
              {unlocked ? (
                <a
                  href={artifactHref("roadmap")}
                  className="rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20"
                >
                  Download Roadmap CSV ↓
                </a>
              ) : null}
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-5">
              {kit.roadmap.map((m) => (
                <div key={m.week} className="rounded-lg border border-rule bg-surface-2 p-3.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-gold">
                    {m.week}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-ink">{m.title}</div>
                  <p className="mt-1.5 text-[11.5px] leading-4 text-ink-soft">{m.deliverable}</p>
                  <div className="mt-2.5 rounded bg-rose-500/10 p-2 text-[11px] text-rose-700 dark:text-rose-300">
                    <strong>Kill-Gate:</strong> {m.killGate}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      {lens === "creator" ? (
        <section className="space-y-6">
          <div className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Deliverable #6 ($15 Value) · Content Creator &amp; Documentary Studio Pack
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  {kit.creatorHooks.length} Fact-Checked Viral Hooks &amp; Licensed Broadcast Charts
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={artifactHref("chart-rpm")}
                  className="rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20"
                >
                  {spec?.primaryChartButtonLabel ?? "Download RPM Chart (.svg) ↓"}
                </a>
                <a
                  href={artifactHref("chart-cashflow")}
                  className="rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20"
                >
                  Download Cash-Trough Chart (.svg) ↓
                </a>
              </div>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {(unlocked ? kit.creatorHooks : kit.creatorHooks.slice(0, 3)).map((h) => (
                <div key={h.id} className="rounded-lg border border-rule bg-surface-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-gold/15 px-2 py-0.5 text-[10.5px] font-semibold text-gold">
                      {h.format}
                    </span>
                    <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      Score {h.viralScore}/99
                    </span>
                  </div>
                  <p className="mt-2 font-serif-display text-base font-semibold text-ink">
                    “{h.hook}”
                  </p>
                  <p className="mt-2 text-xs text-ink-soft">
                    <strong>Hard Anchor Stat:</strong> {h.anchorStat}
                  </p>
                  <p className="mt-1 text-xs text-ink-soft">
                    <strong>Retention Payoff:</strong> {h.retentionPayoff}
                  </p>
                  <a
                    href={h.sourceTimestampUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-[11px] font-semibold text-indigo underline"
                  >
                    Open Primary Timestamp Citation ↗
                  </a>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
                6-Act 16:9 Investigative Documentary Script Architecture
              </h3>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {kit.documentaryOutline.map((act) => (
                  <div key={act.act} className="rounded-lg border border-rule bg-surface-2 p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gold">
                      <span>{act.act}</span>
                      <span className="font-mono">{act.duration}</span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-ink">{act.beatTitle}</div>
                    <p className="mt-1.5 text-xs text-ink-soft">{act.keyEvidence}</p>
                    <p className="mt-2 text-[11px] italic text-muted">
                      Visual: {act.visualSuggestion}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {lens === "agent" ? (
        <section className="space-y-6">
          <div className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                  Deliverable #7 ($20 Combined Value) · AI Agent Skill &amp; Clean-Room Eval Pack
                </div>
                <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
                  Drop-In SKILL.md + {kit.evalScenarios.length} Clean-Room Domain Evals (.jsonl)
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("skill-md", skillMarkdown)}
                  className="rounded-md border border-rule px-3 py-1.5 text-xs font-semibold text-ink hover:border-gold hover:text-gold"
                >
                  {copiedId === "skill-md" ? "Copied SKILL.md ✓" : "Copy SKILL.md"}
                </button>
                {unlocked ? (
                  <>
                    <a
                      href={artifactHref("skill")}
                      className="rounded-md border border-gold/50 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20"
                    >
                      Download SKILL.md ↓
                    </a>
                    <a
                      href={artifactHref("evals")}
                      className="gold-gradient rounded-md px-3 py-1.5 text-xs font-semibold text-navy-deep"
                    >
                      Download {kit.evalScenarios.length} Evals (.jsonl) ↓
                    </a>
                  </>
                ) : null}
              </div>
            </div>

            <pre className="mt-4 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-rule bg-navy-deep p-4 font-mono text-[11.5px] leading-5 text-emerald-200">
              {skillMarkdown}
            </pre>

            <h3 className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-gold">
              Clean-Room Domain Reasoning &amp; Eval Benchmark Preview ({kit.evalScenarios.length} Scenarios)
            </h3>
            <div className="mt-3 space-y-3">
              {(unlocked ? kit.evalScenarios : kit.evalScenarios.slice(0, 3)).map((ev) => (
                <div key={ev.id} className="rounded-lg border border-rule bg-surface-2 p-4">
                  <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.14em]">
                    <span className="rounded bg-indigo/15 px-2 py-0.5 text-indigo">{ev.taskType}</span>
                    <span className="rounded bg-gold/15 px-2 py-0.5 text-gold">{ev.difficulty}</span>
                    <span className="font-mono text-muted">{ev.id}</span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-ink">{ev.prompt}</p>
                  <ul className="mt-2 space-y-1 text-xs text-ink-soft">
                    {ev.groundTruthFacts.map((g) => (
                      <li key={g}>✓ {g}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11.5px] text-rose-700 dark:text-rose-300">
                    <strong>Failure Modes Rejected:</strong> {ev.failureModesToReject.join(" · ")}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* STAGE 5: Live News Delta Watch Connected to Our Global News Engine */}
      <section className="paper-card p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              Stage 5 · Live News Delta Watch (Auto-Linked From Global Archive)
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
              Fresh Market, Streaming &amp; Regional Signals Affecting This Kit
            </h2>
          </div>
          <Link href="/trends" className="text-xs font-semibold text-gold underline">
            Open Full Live Trend Observatory →
          </Link>
        </div>

        {liveDeltaStories.length === 0 ? (
          <p className="mt-4 text-xs text-muted">
            Monitoring incoming regional &amp; streaming feeds — new deltas automatically attach here every 30 minutes.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {liveDeltaStories.map((st) => (
              <Link
                key={st.id}
                href={st.path}
                className="rounded-lg border border-rule bg-surface-2 p-3.5 transition hover:border-gold"
              >
                <div className="flex items-center justify-between text-[10.5px] text-muted">
                  <span className="font-semibold uppercase tracking-[0.12em] text-gold">
                    {st.sourceLabel}
                  </span>
                  <span>Impact {st.impactScore}/100</span>
                </div>
                <div className="mt-1.5 line-clamp-2 text-sm font-semibold text-ink">
                  {st.title}
                </div>
                <div className="mt-1 text-[11px] text-muted">{st.publishedIso}</div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SliderField({
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  disabled,
  onChange,
}: {
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-ink">{label}</span>
        <span className="font-mono font-semibold text-gold">{valueDisplay}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1.5 w-full accent-amber-500 disabled:opacity-50"
      />
    </label>
  );
}

function KpiTile({
  label,
  primary,
  secondary,
  tone = "neutral",
}: {
  label: string;
  primary: string;
  secondary: string;
  tone?: "neutral" | "positive" | "warn" | "danger";
}) {
  const accent =
    tone === "positive"
      ? "text-emerald-700 dark:text-emerald-300"
      : tone === "danger"
        ? "text-rose-600 dark:text-rose-400"
        : tone === "warn"
          ? "text-amber-700 dark:text-amber-300"
          : "text-ink";
  return (
    <div className="rounded-lg border border-rule bg-surface-2 p-3.5">
      <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
        {label}
      </div>
      <div className={`mt-1 font-serif-display text-xl font-bold ${accent}`}>{primary}</div>
      <div className="mt-0.5 text-[11px] text-muted">{secondary}</div>
    </div>
  );
}
