// Page d'ajout MANUEL d'un jeu (sans passer par BGG).
//
// Avec ?wishlist=1 : le checkbox wishlist est pré-coché et le retour
// après save part vers /wishlist/[id] (logique gérée par GameForm via
// le successRedirect par défaut, qui choisit l'URL selon values.wishlist).

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GameForm } from "@/components/game/game-form";
import { listGameTypes } from "@/server/game-types";
import { createGameAction } from "../actions";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewGameManualPage({ searchParams }: Props) {
  const sp = await searchParams;
  const wishlist = sp.wishlist === "1";
  const types = await listGameTypes();

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={wishlist ? "/library/new?wishlist=1" : "/library/new"}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la recherche
      </Link>

      <div>
        <h1 className="text-title font-semibold tracking-tight">
          {wishlist
            ? "Ajouter à la wishlist manuellement"
            : "Ajouter un jeu manuellement"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Pour un jeu introuvable sur BGG ou pour aller plus vite.
        </p>
      </div>

      <GameForm
        availableTypes={types}
        action={createGameAction}
        defaultValues={wishlist ? { wishlist: true } : undefined}
        submitLabel={
          wishlist ? "Ajouter à ma wishlist" : "Ajouter à ma bibliothèque"
        }
        successMessage={
          wishlist ? "Jeu ajouté à ta wishlist" : "Jeu ajouté à ta bibliothèque"
        }
      />
    </div>
  );
}
