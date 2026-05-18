// Page d'ajout manuel d'un jeu.

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GameForm } from "@/components/game/game-form";
import { createGameAction } from "./actions";

export default function NewGamePage() {
  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href="/library"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la bibliothèque
      </Link>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Ajouter un jeu
        </h1>
        <p className="mt-1 text-muted-foreground">
          Renseigne les infos du jeu. Tu pourras tout modifier plus tard.
        </p>
      </div>

      <GameForm
        action={createGameAction}
        submitLabel="Ajouter à ma bibliothèque"
        successMessage="Jeu ajouté à ta bibliothèque"
      />
    </div>
  );
}
