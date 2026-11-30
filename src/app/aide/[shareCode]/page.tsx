// Vue publique read-only de l'aide de jeu (mode table), accessible sans
// compte via le lien/QR partagé par l'owner. Hors du groupe (owner) → pas
// d'auth. Le shareCode est un code aléatoire dédié (PlayerAid.shareCode) —
// même pattern que /n/[shareCode].

import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTitle } from "@/lib/page-title";
import { getPlayerAidByShareCode } from "@/server/player-aid";
import { isPlayerAidEmpty } from "@/lib/validation/player-aid";
import { checkRateLimit } from "@/lib/rate-limit";
import { RateLimited } from "@/components/shared/rate-limited";
import { TableModeView } from "@/components/player-aid/table-mode-view";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ shareCode: string }> };

// Le même chargement sert au titre de l'onglet et à la page : une requête.
const loadAid = cache(getPlayerAidByShareCode);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await loadAid((await params).shareCode);
  return { title: pageTitle("Aide de jeu", result?.gameName) };
}

export default async function PublicPlayerAidPage({ params }: Props) {
  const { shareCode } = await params;

  // Anti-hammering (par shareCode, sans IP — RGPD). Le quota est donc
  // PARTAGÉ par toute la tablée : à six autour du téléphone, 60/min se
  // frôlait. 300/min laisse la place à une vraie soirée sans rien coûter
  // (une lecture indexée). Et on n'affiche plus « introuvable » : le lien
  // n'a rien de cassé, il faut juste attendre.
  const rl = checkRateLimit(`aide:${shareCode}`, {
    limit: 300,
    windowMs: 60_000,
  });
  if (!rl.allowed) return <RateLimited retryAfterMs={rl.retryAfterMs} />;

  const result = await loadAid(shareCode);
  if (!result || isPlayerAidEmpty(result.aid)) notFound();

  return (
    <div className="min-h-dvh bg-ground">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 p-4">
        <h1 className="text-xl font-semibold tracking-tight">
          {result.gameName} — aide de jeu
        </h1>
        <TableModeView aid={result.aid} />
      </div>
    </div>
  );
}
