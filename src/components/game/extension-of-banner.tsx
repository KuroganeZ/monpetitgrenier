// Bandeau des pages d'ajout en mode extension (?extensionOf=) : rappelle
// à quel jeu de base le prochain jeu sera lié, avec une sortie.
// Partagé par la recherche, l'étape « Vérifie » et la saisie à la main.

import Link from "next/link";
import { Puzzle, X } from "lucide-react";

type Props = {
  parentName: string;
  /** La même page, sans ?extensionOf=. */
  cancelHref: string;
};

export function ExtensionOfBanner({ parentName, cancelHref }: Props) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-secondary px-4 py-3 text-sm text-secondary-foreground">
      <Puzzle className="size-4 shrink-0" />
      <p className="min-w-0 flex-1">
        Extension de <span className="font-semibold">{parentName}</span>
      </p>
      <Link
        href={cancelHref}
        aria-label="Ce n'est pas une extension"
        className="-m-2 flex size-9 shrink-0 items-center justify-center rounded-lg transition hover:bg-foreground/10"
      >
        <X className="size-4" />
      </Link>
    </div>
  );
}
