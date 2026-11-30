// Page Paramètres, en sections de cartes : Apparence, Ludothèque
// (colonnes, rangements, tags), BoardGameGeek, Données (export), puis une zone sensible à part, en bas, pour les actions
// qui détruisent des données.

import type { ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  FileJson,
  FileSpreadsheet,
  Settings,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
import { StorageLocationsManager } from "@/components/settings/storage-locations-manager";
import { LibraryColumnsFields } from "@/components/game/library-columns-picker";
import { ThemeToggle } from "@/components/theme-toggle";
import { getTheme } from "@/lib/theme-cookie";
import { getLibraryColumns } from "@/lib/library-columns-cookie";
import { hasBggToken } from "@/lib/bgg";
import { formatRelativeTime } from "@/lib/format-date";
import { listGameTypes } from "@/server/game-types";
import { getBggSummary, listStorageLocations } from "@/server/games";
import { setThemeAction } from "@/app/theme-actions";
import { auth } from "@/auth";
import { LibraryShareCard } from "@/components/settings/library-share-card";
import { getLibraryShareCode } from "@/server/library-share";
import { countGiftReservations, getGiftListCode } from "@/server/gift-list";
import { ownerGiftSummary } from "@/lib/gift-list";
import {
  disableGiftListAction,
  disableLibraryShareAction,
  renewGiftListAction,
  renewLibraryShareAction,
  refreshFromBggAction,
  createGameTypeAction,
  deleteGameTypeAction,
  renameStorageLocationAction,
  seedDefaultGameTypesAction,
  updateGameTypeAction,
} from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Paramètres") };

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
  const session = await auth();
  const [types, theme, bgg, columns, storageLocations, libraryShareCode, giftListCode, gifts] =
    await Promise.all([
      listGameTypes(),
      getTheme(),
      getBggSummary(),
      getLibraryColumns(),
      listStorageLocations(),
      session?.user?.id ? getLibraryShareCode(session.user.id) : null,
      session?.user?.id ? getGiftListCode(session.user.id) : null,
      countGiftReservations(),
    ]);
  const tokenOk = hasBggToken();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title">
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

      <Section id="partage" title="Partage">
        <Card>
          <CardHeader>
            <CardTitle>Partager ma ludothèque</CardTitle>
            <CardDescription>
              Un lien pour montrer ta collection à des amis, sans compte et
              sans rien pouvoir modifier. Ils voient les jeux, leurs fiches,
              règles et vidéos ; jamais tes notes, prix, rangements, prêts
              ni ta liste d&apos;envies.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LibraryShareCard
              shareCode={libraryShareCode}
              renewAction={renewLibraryShareAction}
              disableAction={disableLibraryShareAction}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Ma liste de cadeaux</CardTitle>
            <CardDescription>
              Un lien vers ta liste d&apos;envies : tes proches y réservent
              le jeu qu&apos;ils t&apos;offrent, et les autres le voient
              pris. Toi, tu ne sauras pas lequel. Un jeu passé en
              collection quitte la liste avec sa réservation.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground" data-testid="gift-summary">
              {ownerGiftSummary(gifts.reserved, gifts.total)}
            </p>
            <LibraryShareCard
              shareCode={giftListCode}
              renewAction={renewGiftListAction}
              disableAction={disableGiftListAction}
              path="/cadeaux"
              labels={{
                create: "Créer le lien de la liste",
                disable: "Couper la liste",
                disableConfirm:
                  "Couper la liste de cadeaux ? Le lien ne mènera plus nulle part (les réservations restent).",
                shareTitle: "Ma liste de cadeaux",
              }}
              testId="gift-list-url"
            />
          </CardContent>
        </Card>
      </Section>

      <Section id="ludotheque" title="Ludothèque">
        <Card>
          <CardHeader>
            <CardTitle>Colonnes du tableau</CardTitle>
            <CardDescription>
              Ce que le tableau de la ludothèque affiche à côté du nom du jeu.
              Gardé sur cet appareil : un téléphone n&apos;en montre pas
              autant qu&apos;un ordinateur.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <LibraryColumnsFields columns={columns} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rangements</CardTitle>
            <CardDescription>
              Où sont rangées tes boîtes. Renomme un rangement pour corriger
              une faute ; donne-lui le nom d&apos;un autre pour fusionner les
              deux.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <StorageLocationsManager
              locations={storageLocations}
              renameAction={renameStorageLocationAction}
            />
          </CardContent>
        </Card>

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
                Récupère la note BGG de tous tes jeux importés de BGG, les
                vignettes qui manqueraient, et tague les jeux qui n’ont aucun
                tag d’après leurs catégories BGG, parmi tes tags existants.
                Tes notes, tags, prix et réglages ne sont pas touchés : tu
                peux le relancer quand tu veux.
              </p>
              <BggRefreshButton
                action={refreshFromBggAction}
                disabled={!tokenOk || bgg.count === 0}
              />
            </div>
          </CardContent>
        </Card>
      </Section>

      <Section id="donnees" title="Données">
        <Card>
          <CardHeader>
            <CardTitle>Exporter la collection</CardTitle>
            <CardDescription>
              Tous tes jeux, collection et envies : joueurs, durée, ta note,
              tags, rangement, prix, parties… Le CSV s&apos;ouvre dans un
              tableur, le JSON sert de sauvegarde.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {/* Des liens et pas des boutons : la route répond par un
                fichier en pièce jointe, le navigateur le télécharge.
                cn() fusionne les classes comme le fait <Button> (sinon
                border-transparent de la base masque le contour). */}
            <a
              href="/api/export?format=csv"
              download
              className={cn(
                buttonVariants({ variant: "outline" }),
                "flex-1 basis-40",
              )}
            >
              <FileSpreadsheet />
              Exporter en CSV
            </a>
            <a
              href="/api/export?format=json"
              download
              className={cn(
                buttonVariants({ variant: "outline" }),
                "flex-1 basis-40",
              )}
            >
              <FileJson />
              Exporter en JSON
            </a>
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
