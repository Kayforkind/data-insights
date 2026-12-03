import Link from "next/link";
import { SiteFooterGate } from "./SiteFooterGate";
import { SubscribeForm } from "./SubscribeForm";

/**
 * Broadsheet SEO & trust footer: surfaces all primary rooms, core topic hubs,
 * editorial category desks, RSS/llms discovery, and NavigatorsLab ecosystem
 * links in 1 crawl hop from every public page.
 */
const ROOM_LINKS = [
  { href: "/", label: "Front Page" },
  { href: "/trends", label: "Live Trends" },
  { href: "/launch", label: "Launch & Builder Feed" },
  { href: "/report", label: "Daily Scout Report" },
  { href: "/weekly", label: "Weekly Synthesis" },
  { href: "/ideas", label: "Startup Ideas" },
  { href: "/history", label: "Signal Archive" },
  { href: "/feed.xml", label: "RSS Feed" },
];

const TOPIC_LINKS = [
  { href: "/topics/artificial-intelligence", label: "Artificial Intelligence" },
  { href: "/topics/cybersecurity", label: "Cybersecurity" },
  { href: "/topics/developer-tools", label: "Developer Tools" },
  { href: "/topics/open-source", label: "Open Source" },
  { href: "/topics/startups-funding", label: "Startups & Funding" },
  { href: "/topics/hardware-chips", label: "Hardware & Chips" },
  { href: "/topics/robotics", label: "Robotics" },
  { href: "/topics/quantum-computing", label: "Quantum Computing" },
  { href: "/topics/biotech-health", label: "Biotech & Health" },
  { href: "/topics/climate-tech", label: "Climate Tech" },
];

const DESK_LINKS = [
  { href: "/category/ai", label: "AI Desk" },
  { href: "/category/cybersecurity", label: "Cybersecurity Desk" },
  { href: "/category/software-dev", label: "Software & Dev" },
  { href: "/category/startups-products", label: "Startups & Products" },
  { href: "/category/business-finance", label: "Business & Finance" },
  { href: "/category/space", label: "Space" },
  { href: "/category/climate-energy", label: "Climate & Energy" },
  { href: "/category/gaming", label: "Gaming" },
];

const TRUST_LINKS = [
  { href: "/about", label: "About" },
  { href: "/sources", label: "Sources Registry" },
  { href: "/methodology", label: "Methodology" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
];

export function SiteFooter() {
  return (
    <SiteFooterGate>
      <footer className="mt-16 border-t border-white/10 bg-navy-deep text-white/70">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1fr]">
            <div>
              <div className="font-serif-display text-lg font-semibold text-white">
                Navigators<span className="text-gold">Insights</span>
              </div>
              <p className="mt-2 text-[13px] leading-6">
                A daily intelligence brief and builder feed for technical founders, assembled from
                public sources. We keep the publisher&apos;s headline, a feed thumbnail when
                provided, a capped teaser, and a link out — never republishing full articles.
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-xs">
                <a
                  href="https://navigatorslab.com/"
                  className="text-gold/90 underline decoration-gold/40 underline-offset-4 hover:text-gold"
                >
                  NavigatorsLab Home ↗
                </a>
                <a
                  href="https://navigatorslab.com/tools/"
                  className="text-gold/90 underline decoration-gold/40 underline-offset-4 hover:text-gold"
                >
                  24 Browser Tools ↗
                </a>
                <a
                  href="https://navigatorslab.com/pdf-studio/"
                  className="text-gold/90 underline decoration-gold/40 underline-offset-4 hover:text-gold"
                >
                  PDF Studio ↗
                </a>
              </div>
            </div>

            <nav aria-label="Intelligence rooms">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">
                Intelligence Rooms
              </div>
              <ul className="mt-3 space-y-1.5 text-[13px]">
                {ROOM_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-gold">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Focus topics">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">
                Focus Topics
              </div>
              <ul className="mt-3 space-y-1.5 text-[13px]">
                {TOPIC_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-gold">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Editorial desks">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">
                Editorial Desks
              </div>
              <ul className="mt-3 space-y-1.5 text-[13px]">
                {DESK_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-gold">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="Trust and methodology">
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/45">
                How This Works
              </div>
              <ul className="mt-3 space-y-1.5 text-[13px]">
                {TRUST_LINKS.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="transition hover:text-gold">
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <a href="/llms.txt" className="transition hover:text-gold">
                    llms.txt
                  </a>
                </li>
              </ul>
            </nav>
          </div>

          <div className="mt-8 border-t border-white/10 pt-6">
            <SubscribeForm />
          </div>

          <p className="mt-8 border-t border-white/10 pt-5 text-[11.5px] leading-5 text-white/45">
            Corrections: tell us and we will date the fix. Outbound links go to the original
            publisher, who owns the story — every story page states exactly how much text was
            available when our summary was written.
          </p>
        </div>
      </footer>
    </SiteFooterGate>
  );
}
