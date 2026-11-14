// Le rappel du bilan d'une soirée : « Comment s'est passée la soirée ? »,
// avec un bouton vers l'écran « Bilan de la soirée ». Sur l'accueil après
// une soirée récente, et en haut de la page d'une soirée finie dont le
// bilan n'est pas fait (cf. lib/night-recap.ts).
//
// Signature « Affiche » (moutarde, encre, ombre décalée), comme le billet
// d'une soirée à venir : c'est la chose à faire, elle doit se voir.
//
// Server Component : un lien.

import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";

type Props = {
  nightId: string;
  /** Le titre de la soirée, sur l'accueil ; omis sur sa propre page. */
  title?: string;
};

export function RecapPrompt({ nightId, title }: Props) {
  return (
    <Link
      href={`/nights/${nightId}/bilan`}
      className="group flex items-center gap-3 rounded-xl border-2 border-ink bg-mustard-300 p-3 text-ink shadow-[3px_3px_0_var(--color-ink)] transition-transform motion-safe:active:translate-x-0.5 motion-safe:active:translate-y-0.5 dark:shadow-[3px_3px_0_black]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-mustard-300">
        <Trophy className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-lg leading-tight font-extrabold">
          {title ? `« ${title} » attend son bilan` : "Comment s'est passée la soirée ?"}
        </span>
        <span className="block text-sm">
          À quoi vous avez joué, qui a gagné : 30 secondes.
        </span>
      </span>
      <ArrowRight className="size-5 shrink-0 transition md:group-hover:translate-x-1" aria-hidden />
    </Link>
  );
}
