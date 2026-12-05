import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";

export const metadata: Metadata = buildPageMetadata({
  title: "About Us & How We Work — Navigators Insights",
  description:
    "Who Navigators Insights is, how we synthesize public news, markets, health research, and online discussions into structured briefs, and our publisher-rights and editorial standards.",
  path: "/about",
  ogImage: "/about/about-observatory-hero.jpg",
});

const SYNTHESIS_STAGES = [
  {
    num: "01",
    accent: "bg-[#10B981] text-[#052E16]",
    title: "Public Multi-Source Intake",
    body: "We monitor official government agencies, central banks, financial markets, scientific databases (CDC, NIH/PubMed, ArXiv), global newsrooms, and public video and community discussions on an automated schedule — storing links, headlines, metadata, and short capped teasers while never archiving or republishing full publisher articles.",
  },
  {
    num: "02",
    accent: "bg-[#2563EB] text-white",
    title: "Cross-Verification & Claim Grading",
    body: "Syndicated duplicates are folded into one story cluster, consumer fluff is down-ranked, and viral health or human-performance advice is tested claim by claim against peer-reviewed randomized trials, public-health guidance, and primary clinical sources.",
  },
  {
    num: "03",
    accent: "bg-[#F59E0B] text-[#121212]",
    title: "Decision-Ready Formats",
    body: "Raw streams are distilled into structured formats built for clarity: causal 90-day risk and opportunity story briefs, 3-tier likelihood-banded health and performance guides, live capital-flow analytics, creator scripts, and problem-first startup blueprints.",
  },
  {
    num: "04",
    accent: "bg-[#E11D48] text-white",
    title: "Visual Craft & Open Citations",
    body: "Every dossier pairs direct outbound links to the original reporting or clinical studies with structured diagrams, verified reference photography, and custom editorial artwork so readers can verify every claim directly.",
  },
] as const;

const ROOMS_DIRECTORY = [
  {
    href: "/",
    tag: "News & Desks",
    accent: "#18181B",
    title: "Front Page & 18 Category Desks",
    desc: "Cross-corroborated stories spanning AI, stocks, crypto, commodities, cybersecurity, policy, fraud safety, insurance, science, cosmos, and world culture.",
  },
  {
    href: "/health",
    tag: "100% Free Atlas",
    accent: "#10B981",
    title: "Health, Symptom & Mind Atlas",
    desc: "Interactive Body & Brain zone guide comparing popular online health, sleep, nutrition, confidence, leadership, and burnout advice against clinical evidence.",
  },
  {
    href: "/trends",
    tag: "Live Velocity",
    accent: "#2563EB",
    title: "Live Story-Driven Trends",
    desc: "Topic acceleration across global regions, rank timelines, cross-story themes, and real-time momentum shifts.",
  },
  {
    href: "/analytics",
    tag: "Markets & Data",
    accent: "#F59E0B",
    title: "Data Analytics & Money Flows",
    desc: "Equities, Treasury yields, FX, on-chain liquidity, commodities, and quantitative facts distilled from daily dispatches.",
  },
  {
    href: "/ideas",
    tag: "Builders",
    accent: "#7C3AED",
    title: "Startup & Business Idea Engine",
    desc: "Problem-first venture blueprints grounded in real-world friction — complete with buyer ICPs, incumbent gaps, and 7-day validation tests.",
  },
  {
    href: "/creators",
    tag: "Publishing",
    accent: "#E11D48",
    title: "Content Creators Studio",
    desc: "Video hooks, short-form scripts, and newsletter angles ranked by trend velocity, hook strength, audience value-add, and shelf-life.",
  },
] as const;

export default function AboutPage() {
  const aboutLd = [
    {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "About Us & How We Work — Navigators Insights",
      url: absUrl("/about"),
      image: absUrl("/about/about-observatory-hero.jpg"),
      description:
        "Editorial mission, synthesis methodology, publisher-rights discipline, and disclaimers behind Navigators Insights by NavigatorsLab.",
    },
    buildBreadcrumbLd([
      { name: "Home", path: "/" },
      { name: "About & How We Work", path: "/about" },
    ]),
  ];

  return (
    <main className="min-h-full bg-[#FCFCFA] pb-20 text-[#121212]">
      <JsonLd data={aboutLd} />
      <SiteNav />

      {/* Section 01: Asymmetric Editorial Masthead Hero */}
      <header id="who-we-are" className="border-b-2 border-[#18181B] bg-[#FCFCFA]">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-2">
          <div className="flex flex-col justify-between p-6 sm:p-10 lg:border-r-2 lg:border-[#18181B]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-[#52525B]">
                <span className="rounded-xs bg-[#121212] px-2.5 py-0.5 text-white">
                  NAVIGATORS INSIGHTS · BY NAVIGATORSLAB
                </span>
                <span>·</span>
                <span>ABOUT &amp; METHODOLOGY</span>
              </div>

              <h1 className="mt-4 font-serif-display text-4xl font-black uppercase leading-[1.02] tracking-tight text-[#121212] sm:text-5xl">
                WHO WE ARE &amp; HOW WE WORK
              </h1>

              <p className="mt-4 text-sm font-medium leading-7 text-[#3F3F46] sm:text-[16px]">
                Navigators Insights is an independent intelligence and evidence publication built
                for people who want clarity without noise — founders, operators, investors,
                creators, and everyday readers evaluating health, career, and market decisions.
              </p>

              <p className="mt-3 text-sm leading-7 text-[#52525B]">
                We keep every room focused strictly on the subject in front of you. Everything about
                who we are, what we synthesize, how we rank signals, and how we protect publisher
                rights lives right here on this page.
              </p>
            </div>

            <div className="mt-7 flex flex-wrap gap-2">
              <span className="rounded-full border-2 border-[#18181B] bg-[#10B981] px-3 py-1 text-[11px] font-black uppercase tracking-[0.08em] text-[#052E16]">
                Independent Synthesis
              </span>
              <span className="rounded-full border-2 border-[#18181B] bg-[#F59E0B] px-3 py-1 text-[11px] font-black uppercase tracking-[0.08em] text-[#121212]">
                Primary Citations Linked
              </span>
              <span className="rounded-full border-2 border-[#18181B] bg-white px-3 py-1 text-[11px] font-black uppercase tracking-[0.08em] text-[#121212]">
                Zero Full-Text Scraping
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between bg-[#F3F2EC] p-6 sm:p-10">
            <div className="overflow-hidden rounded-xl border-2 border-[#18181B] bg-[#081121] shadow-[5px_5px_0px_#18181B]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/about/about-observatory-hero.jpg"
                alt="Sunlit architectural research study with a crystal prism focusing scattered light streams into a clear golden beam across blank archival folios"
                loading="eager"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#52525B]">
              <span>From scattered global noise to structured decision clarity</span>
              <Link
                href="/sources"
                className="font-black text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48]"
              >
                Explore Source Registry →
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-14 px-5 pt-12 sm:px-8">
        {/* Section 02: How We Work (4-Stage Synthesis Engine) */}
        <section id="how-we-work" className="scroll-mt-24 space-y-6">
          <div className="grid items-center gap-6 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
                01 · HOW WE WORK
              </div>
              <h2 className="mt-1.5 font-serif-display text-3xl font-black text-[#121212] sm:text-4xl">
                Turning High-Volume Noise Into Verifiable Briefs
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#3F3F46]">
                Modern information feeds reward outrage, repetition, and 60-second shortcuts. Our
                synthesis workflow separates measurable evidence from speculation in four repeatable
                stages — combining deterministic ranking rules, structured language-model research
                assistance, and primary institutional references.
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border-2 border-[#18181B] bg-white shadow-[4px_4px_0px_#18181B]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/about/about-synthesis-craft.jpg"
                alt="Optical glass lens filtering chaotic red and orange filaments into four smooth parallel ribbons of emerald, cobalt, gold, and ivory"
                loading="lazy"
                className="aspect-[16/9] w-full object-cover"
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {SYNTHESIS_STAGES.map((stage) => (
              <article
                key={stage.num}
                className="rounded-xl border-2 border-[#18181B] bg-white p-5 shadow-[4px_4px_0px_#18181B] sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`tnum inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-[#18181B] font-mono text-xs font-black ${stage.accent}`}
                  >
                    {stage.num}
                  </span>
                  <h3 className="font-serif-display text-xl font-black text-[#121212]">
                    {stage.title}
                  </h3>
                </div>
                <p className="mt-3 text-xs leading-6 text-[#3F3F46] sm:text-[13.5px]">
                  {stage.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Section 03: What Lives Across Navigators Insights */}
        <section id="what-we-cover" className="scroll-mt-24 space-y-5">
          <div className="border-b-2 border-[#18181B] pb-4">
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#047857]">
              02 · WHAT WE COVER
            </div>
            <h2 className="mt-1 font-serif-display text-3xl font-black text-[#121212]">
              Six Focused Rooms, One Editorial Standard
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ROOMS_DIRECTORY.map((room) => (
              <Link
                key={room.href}
                href={room.href}
                className="group flex flex-col rounded-xl border-2 border-[#18181B] bg-white p-5 shadow-[4px_4px_0px_#18181B] transition hover:-translate-y-0.5 hover:bg-[#FFFDF5]"
                style={{ borderTop: `5px solid ${room.accent}` }}
              >
                <span className="text-[10.5px] font-black uppercase tracking-[0.16em] text-[#52525B]">
                  {room.tag}
                </span>
                <h3 className="mt-1.5 font-serif-display text-xl font-black text-[#121212] group-hover:text-[#E11D48]">
                  {room.title}
                </h3>
                <p className="mt-2 flex-1 text-xs leading-6 text-[#3F3F46]">{room.desc}</p>
                <span className="mt-4 text-xs font-black text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4">
                  Open Room →
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Section 04: Editorial Standards, Publisher Rights & Disclaimers */}
        <section
          id="editorial-standards"
          className="scroll-mt-24 grid gap-6 lg:grid-cols-2"
        >
          <div className="rounded-xl border-2 border-[#18181B] bg-white p-6 shadow-[4px_4px_0px_#18181B] sm:p-7">
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#121212]">
              03 · PUBLISHER RIGHTS &amp; PROVENANCE
            </div>
            <h2 className="mt-1.5 font-serif-display text-2xl font-black text-[#121212]">
              We Credit Original Reporting — Never Republish It
            </h2>
            <ul className="mt-4 space-y-3 text-xs leading-6 text-[#3F3F46] sm:text-[13px]">
              <li className="flex gap-2.5">
                <span className="shrink-0 font-black text-[#10B981]">▸</span>
                <span>
                  <strong className="text-[#121212]">No full-text scraping:</strong> We keep only
                  the publisher&apos;s headline, feed thumbnail (when provided), a short capped
                  teaser, and a direct outbound link to the original reporting.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="shrink-0 font-black text-[#10B981]">▸</span>
                <span>
                  <strong className="text-[#121212]">Honest source basis:</strong> When a feed
                  provides only a headline without summary context, we never fabricate missing
                  details or disguise thin metadata as deep reporting.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="shrink-0 font-black text-[#10B981]">▸</span>
                <span>
                  <strong className="text-[#121212]">Dated corrections:</strong> When an upstream
                  publisher revises a headline, the prior version is kept in a dated revision log;
                  if we make an error in our own analysis, tell us and we date the fix publicly.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border-2 border-[#18181B] bg-[#FEF9C3] p-6 shadow-[4px_4px_0px_#18181B] sm:p-7">
            <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#121212]">
              04 · EDUCATIONAL &amp; NON-RESPONSIBILITY NOTICE
            </div>
            <h2 className="mt-1.5 font-serif-display text-2xl font-black text-[#121212]">
              Health, Financial &amp; Strategic Disclaimers
            </h2>
            <div className="mt-4 space-y-3 text-xs leading-6 text-[#27272A] sm:text-[13px]">
              <p>
                <strong className="text-[#121212]">Health &amp; Mind Atlas:</strong> All symptom
                decoders, likelihood tiers, and claim comparisons synthesize public clinical
                literature (such as CDC, NIH/PubMed, and peer-reviewed trials) strictly for
                educational literacy.{" "}
                <strong>
                  Nothing on this site is medical advice, clinical diagnosis, or a treatment plan.
                </strong>{" "}
                Always consult a licensed physician, and call 911 or local emergency services
                immediately for urgent red flags (throat or tongue swelling, breathing difficulty,
                chest pain, fainting, or acute emergencies).
              </p>
              <p>
                <strong className="text-[#121212]">Markets, Data &amp; Ideas:</strong> Financial
                analytics, trend scores, and startup blueprints are informational research only and
                not investment, legal, or business advice. NavigatorsLab assumes zero liability for
                personal health, financial, or commercial decisions.
              </p>
            </div>
          </div>
        </section>

        {/* Compact Bottom Utility Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-[#18181B] bg-white px-6 py-4 shadow-[3px_3px_0px_#18181B]">
          <div className="text-xs font-bold text-[#3F3F46]">
            Part of the{" "}
            <a
              href="https://navigatorslab.com/"
              className="font-black text-[#121212] underline decoration-[#E11D48] decoration-2 underline-offset-4 hover:text-[#E11D48]"
            >
              NavigatorsLab
            </a>{" "}
            ecosystem. Questions, tips, or correction requests?
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-black uppercase tracking-[0.08em]">
            <Link href="/sources" className="text-[#121212] hover:text-[#E11D48]">
              Sources →
            </Link>
            <Link href="/contact" className="text-[#121212] hover:text-[#E11D48]">
              Contact →
            </Link>
            <Link href="/privacy" className="text-[#52525B] hover:text-[#121212]">
              Privacy
            </Link>
            <Link href="/terms" className="text-[#52525B] hover:text-[#121212]">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
