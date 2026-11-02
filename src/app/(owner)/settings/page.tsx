// Page Paramètres, en sections de cartes : Apparence, Ludothèque,
// BoardGameGeek, puis une zone sensible à part, en bas, pour les actions
// qui détruisent des données.

import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Settings } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GameTypesManager } from "@/components/settings/game-types-manager";
import { BggRefreshButton } from "@/components/settings/bgg-refresh-button";
import { DangerZone } from "@/components/settings/danger-zone";
import { ThemeToggle } from "@/components/theme-toggle";
import { getTheme } from "@/lib/theme-cookie";
import { hasBggToken } from "@/lib/bgg";
import { formatRelativeTime } from "@/lib/format-date";
import { listGameTypes } from "@/server/game-types";
import { getBggSummary } from "@/server/games";
import { setThemeAction } from "@/app/theme-actions";
import {
  refreshFromBggAction,
  createGameTypeAction,
  deleteGameTypeAction,
  seedDefaultGameTypesAction,
  updateGameTypeAction,
} from "./actions";

/** Un titre de section, avec son ancre (/settings#bgg), puis ses cartes. */
function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="space-y-3">
      <h2 id={`${id}-title`} className="text-lg font-medium">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const [types, theme, bgg] = await Promise.all([
    listGameTypes(),
    getTheme(),
    getBggSummary(),
  ]);
  const tokenOk = hasBggToken();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
          <Settings className="size-7 text-muted-foreground" />
          Paramètres
        </h1>
        <p className="text-muted-foreground">
          Personnalise les options globales de l&apos;application.
        </p>
      </header>

      <Section id="apparence" title="Apparence">
        <Card>
          <CardHeader>
            <CardTitle>Thème</CardTitle>
            <CardDescription>
              Auto suit le réglage clair ou sombre de ton appareil.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeToggle current={theme} setThemeAction={setThemeAction} />
          </CardContent>
        </Card>
      </Section>

      <Section id="ludotheque" title="Ludothèque">
        <Card>
          <CardHeader>
            <CardTitle>Tags de jeux</CardTitle>
            <CardDescription>
              Classe tes jeux par <em>Type de jeu</em>, <em>Mécaniques</em>,{" "}
              <em>Ambiance</em> et <em>Univers</em>. Affichés en badge sur
              chaque jeu et utilisables comme filtre dans la ludothèque.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GameTypesManager
              types={types}
              createAction={createGameTypeAction}
              updateAction={updateGameTypeAction}
              deleteAction={deleteGameTypeAction}
            />
          </CardContent>
        </Card>
      </Section>

      <Section id="bgg" title="BoardGameGeek">
        <Card>
          <CardContent className="space-y-4">
            <ul className="space-y-2 text-sm">
              <li className="flex items-start gap-2">
                {tokenOk ? (
                  <>
                    <CircleCheck className="mt-0.5 size-4 shrink-0 text-teal" />
                    <span>Token BGG configuré.</span>
                  </>
                ) : (
                  <>
                    <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                    <span>
                      Pas de token BGG : la recherche et l&apos;import sont
                      coupés. Ajoute <code>BGG_TOKEN</code> dans le fichier{" "}
                      <code>.env</code> du serveur.
                    </span>
                  </>
                )}
              </li>
              <li className="text-muted-foreground">
                {bgg.count === 0
                  ? "Aucun jeu venu de BGG pour l’instant."
                  : `${bgg.count} jeu${bgg.count > 1 ? "x" : ""} venu${
                      bgg.count > 1 ? "s" : ""
                    } de BGG, dernier ajouté ${formatRelativeTime(bgg.lastAddedAt)}.`}
              </li>
            </ul>
            <div className="space-y-3 border-t pt-4">
              <p className="text-sm text-muted-foreground">
                Récupère la note BGG de tous tes jeux importés de BGG, et les
                vignettes qui manqueraient. Tes notes, prix et réglages ne
                sont pas touchés : tu peux le relancer quand tu veux.
              </p>
              <BggRefreshButton
                action={refreshFromBggAction}
                disabled={!tokenOk || bgg.count === 0}
              />
            </div>
          </CardContent>
        </Card>
      </Section>

      <Section id="zone-sensible" title="Zone sensible">
        <Card className="ring-1 ring-destructive/40">
          <CardContent>
            <DangerZone
              tagCount={types.length}
              seedDefaultsAction={seedDefaultGameTypesAction}
            />
          </CardContent>
        </Card>
      </Section>
    </div>
  );
}
