// Page d'édition d'un jeu existant — partagée entre les jeux de la
// bibliothèque et les jeux de la wishlist (pas de duplication).
//
// Le lien "Retour à la fiche" pointe vers /library/[id] ou /wishlist/[id]
// selon le statut wishlist ACTUEL du jeu. Si l'utilisateur change ce
// statut dans le formulaire, GameForm redirige automatiquement vers la
// bonne fiche (cf. successRedirect par défaut, qui lit values.wishlist).

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GameForm } from "@/components/game/game-form";
import { gameToFormValues, getGameById } from "@/server/games";
import { listGameTypes } from "@/server/game-types";
import { makeUpdateGameAction } from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerGameName } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerGameName(id);
  return { title: pageTitle("Modifier le jeu", name) };
}

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditGamePage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  const updateAction = await makeUpdateGameAction(id);
  const defaultValues = gameToFormValues(game);
  const types = await listGameTypes();
  const backHref = game.wishlist ? `/wishlist/${id}` : `/library/${id}`;

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la fiche
      </Link>

      <div>
        <h1 className="text-title">
          Éditer {game.name}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Modifie les infos du jeu et tes notes personnelles.
        </p>
      </div>

      <GameForm
        defaultValues={defaultValues}
        availableTypes={types}
        action={updateAction}
        submitLabel="Enregistrer les modifications"
        successMessage="Jeu mis à jour"
      />
    </div>
  );
}
