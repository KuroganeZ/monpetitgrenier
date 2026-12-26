import { Mascot } from "@/components/shared/mascot";
import type { MascotMood } from "@/lib/mascot";

// Même regroupement que ratingTier, avec les intervalles en points sur 10.
const tiers: Record<number, { mood: MascotMood; range: string }> = {
  5: { mood: "amour", range: "10/10" },
  4: { mood: "cool", range: "8–9,5/10" },
  3: { mood: "joie", range: "6–7,5/10" },
  2: { mood: "reflexion", range: "4–5,5/10" },
  1: { mood: "dodo", range: "1–3,5/10" },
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
        </span>
      )}
    </span>
  );
}
