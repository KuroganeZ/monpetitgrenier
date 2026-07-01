// Mode table d'un jeu : vue compacte pour la consultation en partie.

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { getGameById } from "@/server/games";
import { getPlayerAid } from "@/server/player-aid";
import { TableModeView } from "@/components/player-aid/table-mode-view";
import { EmptyState } from "@/components/shared/empty-state";
import { NotebookPen } from "lucide-react";

type Props = { params: Promise<{ id: string }> };

export default async function PlayerAidTablePage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  const aid = await getPlayerAid(game);

  return (
    <div className="flex flex-col gap-5 py-4 lg:py-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`/library/${id}`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Retour à la fiche
        </Link>
        <Link
          href={`/library/${id}/aid/edit`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <Pencil className="size-3.5" aria-hidden />
          Éditer
        </Link>
      </div>

      <h1 className="text-xl font-semibold tracking-tight">
        {game.name} — mode table
      </h1>

      {aid ? (
        <TableModeView aid={aid} />
      ) : (
        <EmptyState
          icon={NotebookPen}
          title="Aucune aide de jeu"
          description="Ajoute une aide (ordre du tour, actions, rappels) pour l'avoir sous la main à table."
        />
      )}
    </div>
  );
}
