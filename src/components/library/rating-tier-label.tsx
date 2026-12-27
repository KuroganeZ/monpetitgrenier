import { Mascot } from "@/components/shared/mascot";

// Même regroupement que ratingTier, avec les intervalles en points sur 10.
const tiers: Record<number, { range: string }> = {
  5: { range: "10/10" },
  4: { range: "8–9,5/10" },
  3: { range: "6–7,5/10" },
  2: { range: "4–5,5/10" },
  1: { range: "1–3,5/10" },
  0: { range: "" },
};

export function RatingTierLabel({ tier = 0, label }: { tier?: number; label: string }) {
  const { range } = tiers[tier];
  return (
    <span className="inline-flex flex-1 items-center gap-2 sm:gap-3">
      <Mascot state="accueillir" size={36} plate />
      {label}
      {range && (
        <span className="ml-auto inline-flex items-center gap-1 font-sans text-xs font-bold whitespace-nowrap tabular-nums sm:text-sm">
          {range}
        </span>
      )}
    </span>
  );
}
