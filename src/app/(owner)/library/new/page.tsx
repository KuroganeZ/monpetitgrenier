// Page d'ajout d'un jeu — la recherche BGG d'abord.
//
// Ordre de la page, du plus courant au plus rare :
//   1. la recherche BGG, avec le focus automatique ; un résultat mène à
//      l'étape « Vérifie » (/library/new/bgg/[bggId]) ;
//   2. un lien discret vers la saisie manuelle (/library/new/manual) ;
//   3. l'import de toute une collection BGG, replié en bas de page.
//
// Quand on arrive avec ?wishlist=1 (par exemple depuis /wishlist),
// l'ajout cible la wishlist : titre adapté, BggSearch en mode wishlist,
// lien vers le formulaire manuel qui propage le flag.
//
// ?extensionOf=<id> (action « Ajouter une extension » du message qui suit
// un ajout) : le prochain jeu sera lié à ce jeu de base. Le paramètre
// suit jusqu'à l'étape « Vérifie » ou la saisie à la main.
//
// ?collection=1 ouvre directement l'import de collection (lien de l'état
// vide de la ludothèque) : un fragment seul n'ouvre pas un <details> de
// façon fiable.

import Link from "next/link";
import { ArrowLeft, ChevronDown, Download, PenLine } from "lucide-react";
import { BggSearch } from "@/components/game/bgg-search";
import { BggCollectionImport } from "@/components/game/bgg-collection-import";
import { ExtensionOfBanner } from "@/components/game/extension-of-banner";
import { addGameHref } from "@/lib/add-game-href";
import { findExtensionParent } from "@/server/games";
import { importBggCollectionAction } from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Ajouter un jeu") };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewGamePage({ searchParams }: Props) {
  const sp = await searchParams;
  const wishlist = sp.wishlist === "1";
  const collectionOpen = sp.collection === "1";
  const parent =
    typeof sp.extensionOf === "string"
      ? await findExtensionParent(sp.extensionOf)
      : null;
  const backHref = wishlist ? "/?status=wishlist" : "/";
  const backLabel = wishlist
    ? "Retour à la wishlist"
    : "Retour à la ludothèque";

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={backHref}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {backLabel}
      </Link>

      <div>
        <h1 className="text-title">
          {parent
            ? "Ajouter une extension"
            : wishlist
              ? "Ajouter une envie"
              : "Ajouter un jeu"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          {parent ? "Cherche-la" : "Cherche-le"} sur BoardGameGeek : sa fiche
          se remplit toute seule.
        </p>
      </div>

      {parent ? (
        <ExtensionOfBanner
          parentName={parent.name}
          cancelHref={addGameHref("/library/new", { wishlist })}
        />
      ) : null}

      <BggSearch
        addToWishlist={wishlist}
        extensionOf={parent?.id ?? null}
        // Venu pour importer sa collection : pas de focus (ni de clavier
        // sur téléphone) sur la recherche, tout en haut.
        autoFocus={!collectionOpen}
      />

      <p className="text-sm text-muted-foreground">
        Introuvable sur BGG ?{" "}
        <Link
          href={addGameHref("/library/new/manual", {
            wishlist,
            extensionOf: parent?.id,
          })}
          className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline"
        >
          <PenLine className="size-3.5" />
          Saisir à la main
        </Link>
      </p>

      {/* Ancre visée par l'état vide de la ludothèque. Pas d'import de
          collection quand on ajoute une extension. */}
      {parent ? null : (
        <details
          id="importer-collection"
          open={collectionOpen}
          className="group mt-4 scroll-mt-4 rounded-xl bg-card shadow-xs"
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <Download className="size-4 shrink-0 text-muted-foreground" />
            <span className="flex-1">
              <span className="block text-sm font-medium">
                Importer toute ma collection BGG
              </span>
              <span className="block text-xs text-muted-foreground">
                Tes jeux possédés et ta wishlist, d&apos;un coup.
              </span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
          </summary>
          <div className="space-y-3 border-t px-4 py-4">
            <p className="text-sm text-muted-foreground">
              Saisis ton pseudo BoardGameGeek. Les jeux déjà présents sont
              ignorés.
            </p>
            <BggCollectionImport action={importBggCollectionAction} />
          </div>
        </details>
      )}
    </div>
  );
}
