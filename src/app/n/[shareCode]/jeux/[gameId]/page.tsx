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

import { cache } from "react";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { notFound } from "next/navigation";
import { GuestGameView } from "@/components/game/guest-game-view";
import { GUEST_TAB_KEYS, parseGameTab } from "@/lib/game-detail-tabs";
import { checkRateLimit } from "@/lib/rate-limit";
import { RateLimited } from "@/components/shared/rate-limited";
import { listRulebooks } from "@/server/rulebooks";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import { listGameVideos } from "@/server/game-videos";
import { getGameForGuest } from "@/server/games";
import { getNightForGuest } from "@/server/nights";
import { getRulesGuideForGuest } from "@/server/rules-guide";

export const dynamic = "force-dynamic";

// Le même chargement sert au titre de l'onglet et à la page : une requête.
const loadGame = cache(getGameForGuest);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareCode, gameId } = await params;
  const game = await loadGame(shareCode, gameId);
  return { title: pageTitle(game?.name ?? "Fiche du jeu") };
}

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
    loadGame(shareCode, gameId),
  ]);
  if (!night || !game) notFound();
  const protectedRules=await rawRulesQuarantined(gameId);
  const [rulebooks, videos, storedGuide] = await Promise.all([
    listRulebooks(game.id,"guest"),
    listGameVideos(game.id),
    game.hasRulesGuide ? getRulesGuideForGuest(shareCode, gameId) : null,
  ]);

  const activeTab = parseGameTab(sp.onglet, GUEST_TAB_KEYS);
  const pathname = `/n/${shareCode}/jeux/${gameId}`;

  return (
    <GuestGameView
      game={game}
      protectedRules={protectedRules}
      rulebooks={rulebooks}
      videos={videos}
      backHref={`/n/${shareCode}/jeux`}
      backLabel="Tous les jeux de la soirée"
      rulebookHref={(bookId) => `/n/${shareCode}/livrets/${bookId}`}
      guideBase={storedGuide ? `${pathname}/guide` : null}
      guide={storedGuide?.guide ?? null}
      activeTab={activeTab}
      pathname={pathname}
      searchParams={sp}
    />
  );
}
