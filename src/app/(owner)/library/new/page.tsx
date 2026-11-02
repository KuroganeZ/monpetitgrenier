// Page d'ajout d'un jeu — flux BGG par défaut.
// Saisie manuelle accessible via le sous-chemin /library/new/manual.
//
// Quand on arrive avec ?wishlist=1 (par exemple depuis /wishlist),
// l'ajout cible la wishlist : titre adapté, BggSearch en mode wishlist,
// lien vers le formulaire manuel qui propage le flag.

import Link from "next/link";
import { ArrowLeft, ArrowRight, PenLine } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BggSearch } from "@/components/game/bgg-search";
import { BggCollectionImport } from "@/components/game/bgg-collection-import";
import { importBggCollectionAction, importFromBggAction } from "./actions";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function NewGamePage({ searchParams }: Props) {
  const sp = await searchParams;
  const wishlist = sp.wishlist === "1";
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
        <h1 className="text-title font-semibold tracking-tight">
          {wishlist ? "Ajouter à la wishlist" : "Ajouter un jeu"}
        </h1>
        <p className="mt-1 text-muted-foreground">
          Recherche-le sur BoardGameGeek pour importer toutes ses infos d&apos;un
          clic.
        </p>
      </div>

      <Card className="py-5">
        <CardHeader className="px-5">
          <CardTitle className="text-base">
            Importer depuis BoardGameGeek
          </CardTitle>
          <CardDescription>
            Toutes les infos (joueurs, durée, complexité, éditeur, image...)
            seront pré-remplies.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5">
          <BggSearch
            importAction={importFromBggAction}
            addToWishlist={wishlist}
          />
        </CardContent>
      </Card>

      {/* Ancre visée par l'état vide de la ludothèque. */}
      <Card id="importer-collection" className="scroll-mt-4 py-5">
        <CardHeader className="px-5">
          <CardTitle className="text-base">Importer ma collection</CardTitle>
          <CardDescription>
            Saisis ton pseudo BGG pour importer d&apos;un coup tous tes jeux
            possédés et ta wishlist. Les jeux déjà présents sont ignorés.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-5">
          <BggCollectionImport action={importBggCollectionAction} />
        </CardContent>
      </Card>

      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        ou
        <span className="h-px flex-1 bg-border" />
      </div>

      <Link
        href={wishlist ? "/library/new/manual?wishlist=1" : "/library/new/manual"}
        className="group flex items-center justify-between gap-3 rounded-xl border border-dashed bg-card px-5 py-4 transition hover:border-foreground/40 hover:bg-muted/50"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <PenLine className="size-4" />
          </div>
          <div>
            <p className="font-medium">Saisir manuellement</p>
            <p className="text-xs text-muted-foreground">
              Pour un jeu introuvable sur BGG ou pour aller plus vite.
            </p>
          </div>
        </div>
        <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-foreground" />
      </Link>
    </div>
  );
}
