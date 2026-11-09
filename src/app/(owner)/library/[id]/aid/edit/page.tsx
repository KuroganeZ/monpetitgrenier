// Édition de l'aide de jeu d'un jeu (owner). Pré-remplie avec l'aide
// existante (DB) ou le mock de départ le cas échéant.

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getGameById } from "@/server/games";
import { getPlayerAid } from "@/server/player-aid";
import { PlayerAidEditor } from "@/components/player-aid/player-aid-editor";
import { RulebookManager } from "@/components/player-aid/rulebook-manager";
import { listRulebooks } from "@/server/rulebooks";
import { deleteRulebookAction, savePlayerAidAction } from "./actions";

type Props = { params: Promise<{ id: string }> };

export default async function EditPlayerAidPage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  const result = await getPlayerAid(game.id);
  const aid = result?.aid ?? null;
  const rulebooks = await listRulebooks(game.id);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={`/library/${id}`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la fiche
      </Link>

      <PlayerAidEditor
        gameId={game.id}
        gameName={game.name}
        aid={aid}
        action={savePlayerAidAction}
        hasRulebook={rulebooks.length > 0}
      />

      <RulebookManager
        gameId={game.id}
        rulebooks={rulebooks}
        deleteAction={deleteRulebookAction}
      />
    </div>
  );
}
