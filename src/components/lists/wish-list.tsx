// Onglet « Envies » de Mes listes : les jeux repérés, du plus récent au
// plus ancien, avec le prix noté s'il y en a un, et le geste attendu :
// « Je l'ai ! », qui range le jeu dans la ludothèque sans quitter la liste.

import Link from "next/link";
import { Bookmark } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ToggleWishlistButton,
  type ToggleWishlistAction,
} from "@/components/game/toggle-wishlist-button";
import { BoxThumb } from "@/components/lists/box-thumb";
import { formatRelativeTime } from "@/lib/format-date";
import { formatDuration, formatPlayers, formatPrice } from "@/lib/format-game";
import { gameHref } from "@/lib/lists";
import type { Wish } from "@/server/lists";

type Props = {
  wishes: Wish[];
  toggleAction: ToggleWishlistAction;
};

export function WishList({ wishes, toggleAction }: Props) {
  if (wishes.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="Aucune envie pour l'instant"
        description="Un jeu croisé chez des amis, repéré en boutique ? Note-le ici pour ne pas l'oublier."
        action={
          <Link
            href="/library/new?wishlist=1"
            className={buttonVariants({ variant: "outline" })}
          >
            Ajouter une envie
          </Link>
        }
      />
    );
  }

  return (
    <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
      {wishes.map((wish) => {
        const duration = formatDuration(wish.durationMin, wish.durationMax);
        const price = wish.personalNote?.priceCents;
        return (
          <li key={wish.id} className="flex items-center gap-2 pr-3">
            {/* Le lien couvre le jeu ; « Je l'ai ! » reste à côté, hors du
                lien (un bouton dans un lien égare les lecteurs d'écran). */}
            <Link
              href={gameHref(wish)}
              className="flex min-h-20 min-w-0 flex-1 items-center gap-3 py-3 pl-3 transition active:bg-muted/50 md:hover:bg-muted/40"
            >
              <BoxThumb game={wish} px={56} />
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="block truncate font-semibold">
                  {wish.name}
                </span>
                {wish.parentGame ? (
                  <span className="block truncate text-xs text-muted-foreground">
                    Extension de {wish.parentGame.name}
                  </span>
                ) : null}
                <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    {formatPlayers(wish.minPlayers, wish.maxPlayers)} joueurs
                  </span>
                  {duration ? (
                    <span className="tabular-nums">{duration}</span>
                  ) : null}
                  {price != null ? (
                    <span className="font-semibold text-foreground tabular-nums">
                      ~{formatPrice(price)}
                    </span>
                  ) : null}
                </span>
                <span className="block text-xs text-muted-foreground">
                  Ajouté {formatRelativeTime(wish.createdAt)}
                </span>
              </span>
            </Link>
            <ToggleWishlistButton
              gameId={wish.id}
              isWishlist
              action={toggleAction}
              prominent
              stayOnPage
              gameName={wish.name}
            />
          </li>
        );
      })}
    </ul>
  );
}
