// Fiche d'un jeu pour les INVITÉS d'une soirée.
//
// Autorisée par le shareCode de la soirée : pas de compte, pas de nouveau
// secret à gérer. Un jeu qui n'est pas proposé à cette soirée renvoie 404
// — la règle est dans le `where` de getGameForGuest, pas dans un filtre
// d'affichage.
//
// Ce que l'invité ne voit pas, par construction : le type GuestGame n'a ni
// note perso, ni commentaire, ni prix d'achat, ni lieu de rangement, ni
// donnée de parties. D'où l'absence d'onglet « Nos parties » et d'action
// serveur dans tout l'arbre. La fiche elle-même : components/game/guest-game-view.tsx.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestGameView } from "@/components/game/guest-game-view";
import { GUEST_TAB_KEYS, parseGameTab } from "@/lib/game-detail-tabs";
import { checkRateLimit } from "@/lib/rate-limit";
import { RateLimited } from "@/components/shared/rate-limited";
import { listRulebooks } from "@/server/rulebooks";
import { listGameVideos } from "@/server/game-videos";
import { getGameForGuest } from "@/server/games";
import { getNightForGuest } from "@/server/nights";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fiche du jeu — Mon Petit Grenier",
};

type Props = {
  params: Promise<{ shareCode: string; gameId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function GuestGamePage({ params, searchParams }: Props) {
  const { shareCode, gameId } = await params;
  const sp = await searchParams;

  // Anti-hammering par shareCode + jeu, sans IP (RGPD) — donc quota
  // partagé par toute la tablée. Un dépassement n'est pas une absence :
  // on le dit au lieu de renvoyer « introuvable ».
  const rl = checkRateLimit(`jeu:${shareCode}:${gameId}`, {
    limit: 300,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return (
      <RateLimited
        retryAfterMs={rl.retryAfterMs}
        backHref={`/n/${shareCode}/jeux`}
        backLabel="Tous les jeux de la soirée"
      />
    );
  }

  const [night, game] = await Promise.all([
    getNightForGuest(shareCode),
    getGameForGuest(shareCode, gameId),
  ]);
  if (!night || !game) notFound();
  const [rulebooks, videos] = await Promise.all([
    listRulebooks(game.id),
    listGameVideos(game.id),
  ]);

  const activeTab = parseGameTab(sp.onglet, GUEST_TAB_KEYS);
  const pathname = `/n/${shareCode}/jeux/${gameId}`;

  return (
    <GuestGameView
      game={game}
      rulebooks={rulebooks}
      videos={videos}
      backHref={`/n/${shareCode}/jeux`}
      backLabel="Tous les jeux de la soirée"
      rulebookHref={(bookId) => `/n/${shareCode}/livrets/${bookId}`}
      guideBase={game.hasRulesGuide ? `${pathname}/guide` : null}
      activeTab={activeTab}
      pathname={pathname}
      searchParams={sp}
    />
  );
}
