// Squelette de la fiche d'un jeu de la soirée, avec la boîte qui arrive
// en vol depuis la liste des jeux (cf. components/game/game-detail-skeleton.tsx).

"use client";

import { useParams } from "next/navigation";
import { GameDetailSkeleton } from "@/components/game/game-detail-skeleton";

export default function GuestGameLoading() {
  const { gameId } = useParams<{ gameId: string }>();
  return <GameDetailSkeleton gameId={gameId} />;
}
