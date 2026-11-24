// Onglet « Envies » de Mes listes : les jeux repérés, par priorité (Très
// envie d'abord) puis du plus récent au plus ancien, avec le prix repéré
// s'il y en a un, et le geste attendu : « Je l'ai ! », qui range le jeu
// dans la ludothèque sans quitter la liste.
//
// Le badge de priorité ouvre « Priorité et prix ».

import Link from "next/link";
import { Bookmark } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import {
  ToggleWishlistButton,
  type ToggleWishlistAction,
} from "@/components/game/toggle-wishlist-button";
import { BoxThumb } from "@/components/lists/box-thumb";
import {
  WishSettingsDialog,
  type WishSettingsAction,
} from "@/components/lists/wish-settings-dialog";
import { formatRelativeTime } from "@/lib/format-date";
import { formatDuration, formatPlayers, formatPrice } from "@/lib/format-game";
import { gameHref } from "@/lib/lists";
import type { Wish } from "@/server/lists";

type Props = {
  wishes: Wish[];
  toggleAction: ToggleWishlistAction;
  settingsAction: WishSettingsAction;
};

export function WishList({ wishes, toggleAction, settingsAction }: Props) {
  if (wishes.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        mascot="loupe"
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
          // Le lien est sur le nom, et son ::after couvre toute la ligne :
          // la ligne entière mène à la fiche, mais le badge de priorité et
          // « Je l'ai ! » restent hors du lien (un bouton dans un lien
          // égare les lecteurs d'écran). Ils passent au-dessus (z-10).
          <li
            key={wish.id}
            className="relative flex items-center gap-2 pr-3 transition has-[a:active]:bg-muted/50 md:has-[a:hover]:bg-muted/40"
          >
            <div className="flex min-h-20 min-w-0 flex-1 items-center gap-3 py-3 pl-3">
              <BoxThumb game={wish} px={56} />
              <div className="min-w-0 flex-1 space-y-0.5">
                <Link
                  href={gameHref(wish)}
                  className="block truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                >
                  {wish.name}
                </Link>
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
                </span>
                {/* Priorité et prix côte à côte : c'est ce que règle le
                    badge. */}
                <span className="flex items-center gap-2.5 py-0.5 text-xs">
                  <WishSettingsDialog
                    gameId={wish.id}
                    gameName={wish.name}
                    priority={wish.personalNote?.wishPriority ?? null}
                    priceCents={price ?? null}
                    action={settingsAction}
                    trigger="badge"
                  />
                  {price != null ? (
                    <span className="font-semibold text-foreground tabular-nums">
                      ~{formatPrice(price)}
                    </span>
                  ) : null}
                </span>
                <span className="block text-xs text-muted-foreground">
                  Ajouté {formatRelativeTime(wish.createdAt)}
                </span>
              </div>
            </div>
            <div className="relative z-10">
              <ToggleWishlistButton
                gameId={wish.id}
                isWishlist
                action={toggleAction}
                prominent
                stayOnPage
                gameName={wish.name}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
