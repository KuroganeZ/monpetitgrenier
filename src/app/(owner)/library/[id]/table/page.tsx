// Mode table d'un jeu : vue compacte pour la consultation en partie.

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, NotebookPen, Pencil } from "lucide-react";
import { getGameById } from "@/server/games";
import { getPlayerAid } from "@/server/player-aid";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
import { TableModeView } from "@/components/player-aid/table-mode-view";
import { WhoStarts } from "@/components/play/who-starts";
import { EmptyState } from "@/components/shared/empty-state";

type Props = { params: Promise<{ id: string }> };

export default async function PlayerAidTablePage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  const result = await getPlayerAid(id);
  const aid =
    result !== null && !isPlayerAidEmpty(result.aid) ? result.aid : null;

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
        <div className="flex items-center gap-3">
          <WhoStarts variant="ghost" size="sm" />
          <Link
            href={`/library/${id}/aid/edit`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <Pencil className="size-3.5" aria-hidden />
            Éditer
          </Link>
        </div>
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
