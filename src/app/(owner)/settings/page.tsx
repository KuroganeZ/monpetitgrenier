// Page Paramètres — gestion des types de jeux.

import { Settings } from "lucide-react";
import { GameTypesManager } from "@/components/settings/game-types-manager";
import { ThemeToggle } from "@/components/theme-toggle";
import { getTheme } from "@/lib/theme-cookie";
import { listGameTypes } from "@/server/game-types";
import { toggleThemeAction } from "@/app/theme-actions";
import { BackfillThumbnailsButton } from "@/components/settings/backfill-thumbnails-button";
import {
  backfillThumbnailsAction,
  createGameTypeAction,
  deleteGameTypeAction,
  seedDefaultGameTypesAction,
  updateGameTypeAction,
} from "./actions";

export default async function SettingsPage() {
  const [types, theme] = await Promise.all([listGameTypes(), getTheme()]);

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
          <Settings className="size-7 text-muted-foreground" />
          Paramètres
        </h1>
        <p className="text-muted-foreground">
          Personnalise les options globales de l&apos;application.
        </p>
      </header>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-medium">Apparence</h2>
          <p className="text-sm text-muted-foreground">
            Bascule entre mode clair et sombre.
          </p>
        </div>
        <ThemeToggle current={theme} toggleAction={toggleThemeAction} />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-medium">Tags de jeux</h2>
          <p className="text-sm text-muted-foreground">
            Classe tes jeux par <em>Type de jeu</em>, <em>Mécaniques</em>,{" "}
            <em>Ambiance</em> et <em>Univers</em>. Affichés en badge sur
            chaque jeu et utilisables comme filtre dans la bibliothèque.
          </p>
        </div>
        <GameTypesManager
          types={types}
          createAction={createGameTypeAction}
          updateAction={updateGameTypeAction}
          deleteAction={deleteGameTypeAction}
          seedDefaultsAction={seedDefaultGameTypesAction}
        />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-medium">Maintenance</h2>
          <p className="text-sm text-muted-foreground">
            Les jeux importés avant l&apos;arrivée des vignettes affichent
            l&apos;image pleine résolution dans les listes. Ce bouton récupère
            les vignettes BGG manquantes (opération ponctuelle, idempotente).
          </p>
        </div>
        <BackfillThumbnailsButton action={backfillThumbnailsAction} />
      </section>
    </div>
  );
}
