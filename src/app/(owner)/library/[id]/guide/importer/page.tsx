// Import (ou remplacement) du guide des règles d'un jeu — propriétaire.
//
// Les guides sont rédigés hors de l'app (à partir des livrets officiels) ;
// cette page ne fait que valider et enregistrer le JSON.

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getGameById } from "@/server/games";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {RulesQuarantineNotice} from "@/components/rules-guide/rules-quarantine-notice";
import { getRulesGuide } from "@/server/rules-guide";
import { GuideImportForm } from "@/components/rules-guide/guide-import-form";
import { deleteRulesGuideAction, importRulesGuideAction } from "./actions";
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
  return { title: pageTitle("Importer un guide", name) };
}

type Props = { params: Promise<{ id: string }> };

export default async function ImportRulesGuidePage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();
  if(await rawRulesQuarantined(id))return <RulesQuarantineNotice/>;
  const existing = await getRulesGuide(id);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={existing ? `/library/${id}/guide` : `/library/${id}?onglet=regles`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        {existing ? "Retour au guide" : "Retour à la fiche"}
      </Link>

      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          {existing ? "Remplacer" : "Importer"} le guide des règles — {game.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Un fichier JSON au format « guide des règles » (le même que les prototypes
          HTML). Il est vérifié avant l&apos;enregistrement : liens entre fiches, sources
          et catégories doivent tous exister.
        </p>
        {existing ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Guide actuel : version {existing.guide.version ?? "non renseignée"},{" "}
            {existing.guide.fiches.length} fiches. L&apos;import le remplace en entier.
          </p>
        ) : null}
      </div>

      <GuideImportForm
        gameId={game.id}
        gameName={game.name}
        gameBggId={game.bggId}
        hasExisting={existing !== null}
        importAction={importRulesGuideAction}
        deleteAction={deleteRulesGuideAction}
      />
    </div>
  );
}
