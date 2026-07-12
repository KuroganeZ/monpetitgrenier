// Vue publique read-only de l'aide de jeu (mode table), accessible sans
// compte via le lien/QR partagé par l'owner. Hors du groupe (owner) → pas
// d'auth. Le shareCode est un code aléatoire dédié (PlayerAid.shareCode) —
// même pattern que /n/[shareCode].

import { notFound } from "next/navigation";
import { getPlayerAidByShareCode } from "@/server/player-aid";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
import { checkRateLimit } from "@/lib/rate-limit";
import { TableModeView } from "@/components/player-aid/table-mode-view";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ shareCode: string }> };

export default async function PublicPlayerAidPage({ params }: Props) {
  const { shareCode } = await params;

  // Anti-hammering (par shareCode, sans IP — RGPD). Route publique qui
  // touche la DB : 60 lectures/min par lien, largement assez pour une table.
  const rl = checkRateLimit(`aide:${shareCode}`, {
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) notFound();

  const result = await getPlayerAidByShareCode(shareCode);
  if (!result || isPlayerAidEmpty(result.aid)) notFound();

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 p-4">
      <h1 className="text-xl font-semibold tracking-tight">
        {result.gameName} — aide de jeu
      </h1>
      <TableModeView aid={result.aid} />
    </div>
  );
}
