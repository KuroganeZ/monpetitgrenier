// « Trouver le meilleur prix » sur la fiche d'un jeu de la liste d'envies :
// un bouton par boutique, qui ouvre sa recherche déjà remplie avec le nom
// du jeu (cf. lib/price-search.ts, et pourquoi il n'y a pas de comparateur
// automatique).
//
// Server Component : de simples liens.

import { ExternalLink, Tag } from "lucide-react";
import { formatPrice } from "@/lib/format-game";
import { PRICE_SHOPS } from "@/lib/price-search";

type Props = {
  gameName: string;
  /** Le prix repéré, saisi dans « Priorité et prix ». */
  spottedPriceCents?: number | null;
};

export function PriceSearchLinks({ gameName, spottedPriceCents }: Props) {
  return (
    <section aria-labelledby="prix" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="prix" className="font-heading text-xl font-extrabold">
          Trouver le meilleur prix
        </h2>
        {spottedPriceCents != null ? (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Tag className="size-3.5" aria-hidden />
            Prix repéré :{" "}
            <span className="font-semibold text-foreground tabular-nums">
              {formatPrice(spottedPriceCents)}
            </span>
          </p>
        ) : null}
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {PRICE_SHOPS.map((shop) => (
          <li key={shop.id}>
            <a
              href={shop.url(gameName)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Chercher ${gameName} sur ${shop.name} (nouvel onglet)`}
              className="flex min-h-14 items-center justify-between gap-2 rounded-xl border border-paper-edge bg-paper px-3 py-2 text-paper-foreground shadow-[0_3px_0_var(--paper-shadow)] transition-[translate,box-shadow] duration-150 ease-glide active:translate-y-[3px] active:shadow-none"
            >
              <span className="min-w-0">
                <span className="block truncate font-heading text-base font-extrabold">
                  {shop.name}
                </span>
                <span className="block truncate text-xs text-paper-muted">
                  {shop.hint}
                </span>
              </span>
              <ExternalLink className="size-4 shrink-0 text-paper-accent" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Chaque bouton ouvre la recherche de la boutique avec le nom du jeu.
        idealo compare à lui seul des dizaines de vendeurs.
      </p>
    </section>
  );
}
