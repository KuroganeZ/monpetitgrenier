// Page d'ajout MANUEL d'un jeu (sans passer par BGG). Même formulaire
// court que l'étape « Vérifie » d'un import BGG.
//
// Avec ?extensionOf=<id> : il devient l'extension de ce jeu de base.
// Après l'ajout : retour sur la recherche, message « X est rangé ».

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ExtensionOfBanner } from "@/components/game/extension-of-banner";
import { GameForm } from "@/components/game/game-form";
import { addGameHref } from "@/lib/add-game-href";
import { listGameTypes } from "@/server/game-types";
import { findExtensionParent } from "@/server/games";
import { createGameAction } from "../actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Saisir un jeu à la main") };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewGameManualPage({ searchParams }: Props) {
  const sp = await searchParams;
  const parent =
    typeof sp.extensionOf === "string"
      ? await findExtensionParent(sp.extensionOf)
      : null;
  const types = await listGameTypes();

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={addGameHref("/library/new", {
          extensionOf: parent?.id,
        })}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la recherche
      </Link>

      <div>
        <h1 className="text-title">
          Saisir à la main
        </h1>
        <p className="mt-1 text-muted-foreground">
          Un jeu introuvable sur BGG ? Note l&apos;essentiel.
        </p>
      </div>

      {parent ? (
        <ExtensionOfBanner
          parentName={parent.name}
          cancelHref={addGameHref("/library/new/manual", {})}
        />
      ) : null}

      <GameForm
        layout="essentials"
        availableTypes={types}
        action={createGameAction.bind(null, parent?.id ?? null)}
        submitLabel="Ranger dans le grenier"
        afterAdd={{
          searchHref: addGameHref("/library/new", {}),
          extensionOf: parent,
          offerExtension: true,
        }}
      />
    </div>
  );
}
