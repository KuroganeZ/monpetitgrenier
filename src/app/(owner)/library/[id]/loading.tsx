// Squelette de la fiche jeu, avec la boîte qui arrive en vol (cf.
// components/game/game-detail-skeleton.tsx).

"use client";

import { useParams } from "next/navigation";
import { GameDetailSkeleton } from "@/components/game/game-detail-skeleton";

export default function GameDetailLoading() {
  const { id } = useParams<{ id: string }>();
  return <GameDetailSkeleton gameId={id} owner />;
}
