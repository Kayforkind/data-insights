import { SmartImage } from "@/components/SmartImage";

export function LeaderPortrait({ name, src, credit }: { name: string; src?: string; credit?: string }) {
  return (
    <figure className="relative overflow-hidden rounded-md border border-white/15 bg-navy-deep shadow-2xl">
      <SmartImage src={src} alt={`${name} portrait`} fallbackLabel={name} fallbackAccent="#d6b16a" className="aspect-[4/5] w-full" />
      <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-deep via-navy-deep/80 to-transparent px-5 pb-4 pt-16 text-[10px] uppercase tracking-[0.12em] text-white/60">
        {credit ?? "Publicly sourced portrait"}
      </figcaption>
    </figure>
  );
}
