// La fiche d'un jeu de la ludothèque partagée. Autorisée par le lien de la
// ludothèque (getGameForLibraryShare) ; la fiche elle-même est celle des
// invités de soirée (components/game/guest-game-view.tsx).

import { cache } from "react";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { notFound } from "next/navigation";
import { GuestGameView } from "@/components/game/guest-game-view";
import { RateLimited } from "@/components/shared/rate-limited";
import { GUEST_TAB_KEYS, parseGameTab } from "@/lib/game-detail-tabs";
import { checkRateLimit } from "@/lib/rate-limit";
import { listGameVideos } from "@/server/game-videos";
import { getGameForLibraryShare } from "@/server/games";
import { listRulebooks } from "@/server/rulebooks";
import {rawRulesQuarantined, rawRulesFamilyProtected} from "@/server/griotte-raw-quarantine";
import { resolveLibraryAccess } from "@/server/library-share";
import { getRulesGuideForLibraryShare } from "@/server/rules-guide";

export const dynamic = "force-dynamic";

// Le même chargement sert au titre de l'onglet et à la page : une requête.
const loadGame = cache(getGameForLibraryShare);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareCode, gameId } = await params;
  const game = await loadGame(shareCode, gameId);
  return { title: pageTitle(game?.name ?? "Fiche du jeu") };
}

type Props = {
  params: Promise<{ shareCode: string; gameId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function SharedLibraryGamePage({ params, searchParams }: Props) {
  const { shareCode, gameId } = await params;
  const sp = await searchParams;

  const rl = checkRateLimit(`ludo-jeu:${shareCode}:${gameId}`, { limit: 300, windowMs: 60_000 });
  if (!rl.allowed) {
    return (
      <RateLimited
        retryAfterMs={rl.retryAfterMs}
        backHref={`/l/${shareCode}`}
        backLabel="La ludothèque"
      />
    );
  }

  const game = await loadGame(shareCode, gameId);
  if (!game) notFound();
  const protectedRules = game.workspace ? await rawRulesFamilyProtected(gameId) : await rawRulesQuarantined(gameId);
  const [rulebooks, videos, storedGuide] = await Promise.all([
    game.workspace ? [] : listRulebooks(game.id,"guest"),
    game.workspace && protectedRules ? [] : listGameVideos(game.id),
    game.hasRulesGuide ? getRulesGuideForLibraryShare(shareCode, gameId) : null,
  ]);

  if (game.workspace && !(await resolveLibraryAccess(shareCode))?.workspace) notFound();
  return (
    <GuestGameView
      game={game}
      workspaceNote={game.workspaceNote}
      workspace={game.workspace}
      workspaceGriotteHref={game.workspace && !protectedRules && storedGuide ? `/l/${encodeURIComponent(shareCode)}/griotte/jeu/${encodeURIComponent(gameId)}` : undefined}
      protectedRules={protectedRules}
      rulebooks={rulebooks}
      videos={videos}
      backHref={`/l/${shareCode}`}
      backLabel="Toute la ludothèque"
      rulebookHref={(bookId) => `/l/${shareCode}/livrets/${bookId}`}
      guideBase={storedGuide ? `/l/${shareCode}/jeux/${gameId}/guide` : null}
      guide={storedGuide?.guide ?? null}
      activeTab={parseGameTab(sp.onglet, GUEST_TAB_KEYS)}
      pathname={`/l/${shareCode}/jeux/${gameId}`}
      searchParams={sp}
    />
  );
}
