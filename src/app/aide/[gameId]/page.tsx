// Vue publique read-only de l'aide de jeu (mode table), accessible sans
// compte via le lien/QR partagé par l'owner. Hors du groupe (owner) → pas
// d'auth. Le gameId (cuid) sert de token non devinable.

import { notFound } from "next/navigation";
import { getGameById } from "@/server/games";
import { getPlayerAid } from "@/server/player-aid";
import { TableModeView } from "@/components/player-aid/table-mode-view";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ gameId: string }> };

export default async function PublicPlayerAidPage({ params }: Props) {
  const { gameId } = await params;
  const game = await getGameById(gameId);
  if (!game) notFound();

  const aid = await getPlayerAid(game);
  if (!aid) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 p-4">
      <h1 className="text-xl font-semibold tracking-tight">
        {game.name} — aide de jeu
      </h1>
      <TableModeView aid={aid} />
    </div>
  );
}
