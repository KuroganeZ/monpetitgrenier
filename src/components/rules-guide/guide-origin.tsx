// La pastille « origine » d'une fiche : la boîte d'où elle vient
// (« Prophecy of Kings », « Branch & Claw »). Discrète, à côté du titre,
// dans les listes, les cartes et la fiche. Rien si le guide ne la donne pas.

import { cn } from "@/lib/utils";

export function OriginPill({ origine, className }: { origine?: string | null; className?: string }) {
  const text = origine?.trim();
  if (!text) return null;
  return (
    <span
      className={cn(
        "inline-flex max-w-full shrink-0 items-center rounded-full border border-teal/30 bg-teal/10 px-2 py-0.5 text-[11px] leading-tight font-semibold text-teal",
        className,
      )}
    >
      <span className="sr-only">Origine : </span>
      <span className="truncate">{text}</span>
    </span>
  );
}
