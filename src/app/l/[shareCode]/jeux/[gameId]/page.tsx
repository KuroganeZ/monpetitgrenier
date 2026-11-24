// La fiche d'un jeu de la ludothèque partagée. Autorisée par le lien de la
// ludothèque (getGameForLibraryShare) ; la fiche elle-même est celle des
// invités de soirée (components/game/guest-game-view.tsx).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuestGameView } from "@/components/game/guest-game-view";
import { RateLimited } from "@/components/shared/rate-limited";
import { GUEST_TAB_KEYS, parseGameTab } from "@/lib/game-detail-tabs";
import { checkRateLimit } from "@/lib/rate-limit";
import { listGameVideos } from "@/server/game-videos";
import { getGameForLibraryShare } from "@/server/games";
import { listRulebooks } from "@/server/rulebooks";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fiche du jeu — Mon Petit Grenier",
};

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

  const game = await getGameForLibraryShare(shareCode, gameId);
  if (!game) notFound();
  const [rulebooks, videos] = await Promise.all([
    listRulebooks(game.id),
    listGameVideos(game.id),
  ]);

  return (
    <GuestGameView
      game={game}
      rulebooks={rulebooks}
      videos={videos}
      backHref={`/l/${shareCode}`}
      backLabel="Toute la ludothèque"
      rulebookHref={(bookId) => `/l/${shareCode}/livrets/${bookId}`}
      guideBase={game.hasRulesGuide ? `/l/${shareCode}/jeux/${gameId}/guide` : null}
      activeTab={parseGameTab(sp.onglet, GUEST_TAB_KEYS)}
      pathname={`/l/${shareCode}/jeux/${gameId}`}
      searchParams={sp}
    />
  );
}
