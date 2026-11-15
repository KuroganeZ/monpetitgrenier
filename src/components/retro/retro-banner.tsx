// L'encart « Ta rétro 2026 est prête » de l'accueil : seulement en
// décembre et en janvier (cf. lib/retro.ts), et seulement si l'année a
// quelque chose à raconter.
//
// Server Component autonome : il fait sa propre requête, l'accueil n'a
// qu'à le poser.

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { defaultRetroYear, isRetroSeason } from "@/lib/retro";
import { hasYearActivity } from "@/server/retro";

export async function RetroBanner() {
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const now = new Date();
  if (!isRetroSeason(now)) return null;
  const year = defaultRetroYear(now);
  if (!(await hasYearActivity(year, now))) return null;

  return (
    <Link
      href={`/retro/${year}`}
      className="group flex items-center gap-3 rounded-xl border-2 border-ink bg-[#264865] p-3 text-[#F3EBDB] shadow-[3px_3px_0_var(--color-ink)] transition-transform motion-safe:active:translate-x-0.5 motion-safe:active:translate-y-0.5 dark:border-[#F3EBDB]/40 dark:shadow-[3px_3px_0_black]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#FBC65E] text-ink">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg leading-tight font-extrabold">
          Ta rétro {year} est prête
        </span>
        <span className="block text-sm text-[#F3EBDB]/80">
          Les jeux, les gagnants, les soirées de l&apos;année : à partager.
        </span>
      </span>
      <ArrowRight className="size-5 shrink-0 transition md:group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}
