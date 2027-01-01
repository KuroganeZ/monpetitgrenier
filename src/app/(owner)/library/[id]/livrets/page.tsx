// Les livrets de règles (PDF) d'un jeu, côté propriétaire : les envoyer et
// les retirer. Le bot et l'onglet Règles y renvoient pour ajouter un livret.
// (Ancienne adresse : /library/[id]/livrets, redirigée par next.config.ts.)

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getGameById } from "@/server/games";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {RulesQuarantineNotice} from "@/components/rules-guide/rules-quarantine-notice";
import { RulebookManager } from "@/components/rulebook/rulebook-manager";
import { listRulebooks } from "@/server/rulebooks";
import { deleteRulebookAction } from "./actions";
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
  return { title: pageTitle("Livrets de règles", name) };
}

type Props = { params: Promise<{ id: string }> };

export default async function RulebooksPage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();
  if(await rawRulesQuarantined(id))return <RulesQuarantineNotice/>;
  const rulebooks = await listRulebooks(game.id);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={`/library/${id}?onglet=regles`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la fiche
      </Link>

      <h1 className="text-xl font-semibold tracking-tight">
        Livrets de règles — {game.name}
      </h1>

      <RulebookManager
        gameId={game.id}
        rulebooks={rulebooks}
        deleteAction={deleteRulebookAction}
      />
    </div>
  );
}
