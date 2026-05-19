// Page d'ajout MANUEL d'un jeu (sans passer par BGG).

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GameForm } from "@/components/game/game-form";
import { listGameTypes } from "@/server/game-types";
import { createGameAction } from "../actions";

export default async function NewGameManualPage() {
  const types = await listGameTypes();
  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href="/library/new"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la recherche
      </Link>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Ajouter un jeu manuellement
        </h1>
        <p className="mt-1 text-muted-foreground">
          Pour un jeu introuvable sur BGG ou pour aller plus vite.
        </p>
      </div>

      <GameForm
        availableTypes={types}
        action={createGameAction}
        submitLabel="Ajouter à ma bibliothèque"
        successMessage="Jeu ajouté à ta bibliothèque"
      />
    </div>
  );
}
