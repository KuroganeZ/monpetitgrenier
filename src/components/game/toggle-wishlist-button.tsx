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
import { Bookmark, Library, Loader2 } from "lucide-react";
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
};

export function ToggleWishlistButton({ gameId, isWishlist, action }: Props) {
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
          : "Ajouté à ta bibliothèque",
      );
      // Redirige vers l'URL canonique du nouveau statut.
      router.push(
        result.wishlist ? `/wishlist/${gameId}` : `/library/${gameId}`,
      );
      router.refresh();
    });
  }

  const Icon = isPending
    ? Loader2
    : isWishlist
      ? Library
      : Bookmark;

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={isPending}
      aria-label={
        isWishlist
          ? "Mettre dans ma collection"
          : "Déplacer dans ma wishlist"
      }
    >
      <Icon className={isPending ? "animate-spin" : undefined} />
      {isWishlist ? "Mettre en collection" : "Mettre en wishlist"}
    </Button>
  );
}
