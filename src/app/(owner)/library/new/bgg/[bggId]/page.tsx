// Étape « Vérifie » de l'ajout d'un jeu BGG : on arrive ici depuis un
// résultat de la recherche (/library/new).
//
// Le serveur lit les détails BGG (en cache 24 h, souvent déjà chauds grâce
// à la recherche) et préremplit le formulaire court : nom, joueurs, durée,
// tags ; le reste est replié dans « Plus de détails ».
//
// Paramètres d'URL :
//   ?name=     le nom choisi dans la recherche (souvent le titre français),
//              gardé seulement s'il est connu de BGG ;
//   ?wishlist=1  ajout à la wishlist plutôt qu'au grenier ;
//   ?extensionOf=<id>  le jeu devient l'extension de ce jeu de base.
//
// Jeu déjà en base → on file vers sa fiche plutôt qu'un second import.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Dices, PenLine, TriangleAlert } from "lucide-react";
import { ExtensionOfBanner } from "@/components/game/extension-of-banner";
import { GameForm } from "@/components/game/game-form";
import { addGameHref } from "@/lib/add-game-href";
import { BggAuthError, getGameDetails, type BggGameDetails } from "@/lib/bgg";
import { bggDetailsToFormValues } from "@/lib/validation/game";
import { listGameTypes } from "@/server/game-types";
import { findExtensionParent, findGameByBggId } from "@/server/games";
import { importFromBggAction } from "../../actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Ajouter depuis BoardGameGeek") };

type Props = {
  params: Promise<{ bggId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function VerifyBggGamePage({
  params,
  searchParams,
}: Props) {
  const { bggId: rawId } = await params;
  const sp = await searchParams;
  const bggId = Number(rawId);
  if (!Number.isInteger(bggId) || bggId <= 0) notFound();

  const wishlist = sp.wishlist === "1";
  const name = typeof sp.name === "string" ? sp.name : undefined;
  const parent =
    typeof sp.extensionOf === "string"
      ? await findExtensionParent(sp.extensionOf)
      : null;
  const extensionOf = parent?.id;
  const manualHref = addGameHref("/library/new/manual", {
    wishlist,
    extensionOf,
  });

  const existing = await findGameByBggId(bggId);
  if (existing) redirect(`/library/${existing.id}`);

  // BGG peut être en panne ou sans token : on le dit, avec une sortie.
  let details: BggGameDetails | null;
  let bggError: string | null = null;
  try {
    details = await getGameDetails(bggId);
  } catch (err) {
    details = null;
    bggError =
      err instanceof BggAuthError
        ? err.message
        : "BGG ne répond pas. Réessaie dans quelques instants.";
  }
  if (!details && !bggError) notFound();

  const types = await listGameTypes();

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={addGameHref("/library/new", { wishlist, extensionOf })}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la recherche
      </Link>

      {details ? (
        <>
          <div className="flex items-center gap-4">
            {details.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={details.thumbnailUrl}
                alt=""
                className="size-16 shrink-0 rounded-lg bg-muted object-cover shadow-xs"
              />
            ) : (
              <span className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-muted">
                <Dices className="size-6 text-muted-foreground" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="text-title">
                Vérifie
              </h1>
              <p className="text-sm text-muted-foreground">
                {details.name}
                {details.yearPublished ? ` (${details.yearPublished})` : ""},
                d&apos;après BGG
              </p>
            </div>
          </div>

          {parent ? (
            <ExtensionOfBanner
              parentName={parent.name}
              cancelHref={addGameHref(`/library/new/bgg/${bggId}`, {
                name,
                wishlist,
              })}
            />
          ) : null}

          <GameForm
            layout="essentials"
            availableTypes={types}
            action={importFromBggAction.bind(null, bggId, parent?.id ?? null)}
            defaultValues={bggDetailsToFormValues(details, { name, wishlist })}
            submitLabel={
              wishlist ? "Ajouter à mes envies" : "Ranger dans le grenier"
            }
            afterAdd={{
              searchHref: addGameHref("/library/new", { wishlist }),
              extensionOf: parent,
              // Une extension BGG n'a pas d'extension à elle.
              offerExtension: !details.isExpansion,
            }}
          />
        </>
      ) : (
        <div className="space-y-3 rounded-xl border border-mustard-200 bg-mustard-50 p-4 text-sm text-mustard-900 dark:border-mustard-300/35 dark:bg-mustard-300/15 dark:text-mustard-100">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert className="size-4 shrink-0" />
            Impossible de lire ce jeu sur BGG
          </p>
          <p>{bggError}</p>
          <Link
            href={manualHref}
            className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
          >
            <PenLine className="size-3.5" />
            Saisir à la main
          </Link>
        </div>
      )}
    </div>
  );
}
