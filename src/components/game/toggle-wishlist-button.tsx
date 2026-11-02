// Bouton "Déplacer en wishlist" / "Mettre dans ma collection" affiché sur
// la fiche d'un jeu.
//
// Au clic : appelle l'action serveur, affiche un toast, puis redirige
// vers l'URL canonique correspondant au nouveau statut. Le redirect est
// nécessaire car l'URL actuelle ne correspond plus au statut du jeu et
// déclencherait un cross-redirect au prochain refresh.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Library, Loader2, PackageCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export type ToggleWishlistAction = (
  id: string,
) => Promise<
  { ok: true; wishlist: boolean } | { ok: false; error: string }
>;

type Props = {
  gameId: string;
  /** Statut actuel du jeu — détermine l'intitulé et l'icône du bouton. */
  isWishlist: boolean;
  action: ToggleWishlistAction;
  /**
   * Version mise en avant, en tête de fiche wishlist : bouton plein et
   * libellé « Je l'ai ! » — c'est LE geste attendu sur un jeu désiré.
   */
  prominent?: boolean;
  /**
   * Reste sur la page au lieu d'aller à la fiche : depuis « Mes listes »,
   * le jeu quitte simplement la liste des envies.
   */
  stayOnPage?: boolean;
  /**
   * Nom du jeu, ajouté au nom lu par les lecteurs d'écran : dans une liste,
   * dix « Je l'ai ! » identiques ne disent pas de quel jeu il s'agit.
   */
  gameName?: string;
};

export function ToggleWishlistButton({
  gameId,
  isWishlist,
  action,
  prominent = false,
  stayOnPage = false,
  gameName,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const result = await action(gameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        result.wishlist
          ? "Déplacé dans ta wishlist"
          : "Ajouté à ta ludothèque",
      );
      // Redirige vers l'URL canonique du nouveau statut.
      if (!stayOnPage) {
        router.push(
          result.wishlist ? `/wishlist/${gameId}` : `/library/${gameId}`,
        );
      }
      router.refresh();
    });
  }

  const Icon = isPending
    ? Loader2
    : isWishlist
      ? prominent
        ? PackageCheck
        : Library
      : Bookmark;

  return (
    <Button
      type="button"
      variant={prominent ? "default" : "outline"}
      onClick={handleClick}
      disabled={isPending}
      // Le nom lu commence par le libellé visible (WCAG 2.5.3) : une
      // commande vocale « Je l'ai » doit trouver le bouton.
      aria-label={
        isWishlist
          ? prominent
            ? gameName
              ? `Je l'ai ! Mettre ${gameName} dans ma collection`
              : "Je l'ai ! Mettre dans ma collection"
            : "Mettre dans ma collection"
          : "Déplacer dans ma wishlist"
      }
    >
      <Icon className={isPending ? "animate-spin" : undefined} />
      {isWishlist
        ? prominent
          ? "Je l'ai !"
          : "Mettre en collection"
        : "Mettre en wishlist"}
    </Button>
  );
}
