import { Star } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import type { MascotMood } from "@/lib/mascot";

// Même regroupement que ratingTier, y compris les demi-étoiles.
const tiers: Record<number, { mood: MascotMood; range: string }> = {
  5: { mood: "amour", range: "5" },
  4: { mood: "cool", range: "4 – 4,5" },
  3: { mood: "joie", range: "3 – 3,5" },
  2: { mood: "reflexion", range: "2 – 2,5" },
  1: { mood: "dodo", range: "0,5 – 1,5" },
  0: { mood: "loupe", range: "" },
};

export function RatingTierLabel({ tier = 0, label }: { tier?: number; label: string }) {
  const { mood, range } = tiers[tier];
  return (
    <span className="inline-flex flex-1 items-center gap-2 sm:gap-3">
      <Mascot mood={mood} size={36} className="rounded-full bg-[#fff8ea] p-0.5" />
      {label}
      {range && (
        <span className="ml-auto inline-flex items-center gap-1 font-sans text-xs font-bold whitespace-nowrap tabular-nums sm:text-sm">
          {range}
          <Star className="size-3.5 fill-current" aria-hidden />
          <span className="sr-only">étoiles</span>
        </span>
      )}
    </span>
  );
}
