// Fiche détaillée d'un jeu de la WISHLIST.
//
// Si le jeu n'est plus wishlist (déjà déplacé en bibliothèque), on
// redirige vers /library/[id]. L'URL canonique d'un jeu suit son statut.

import { notFound, redirect } from "next/navigation";
import { GameDetailView } from "@/components/game/game-detail-view";
import {
  getGameById,
  getGamePlayHistory,
  getGamePlayStats,
  listGamesLinkableAsExtension,
  listGamesLinkableAsParent,
  listGames,
} from "@/server/games";
import { findOverlap, overlapTitle } from "@/lib/wishlist-overlap";
import Link from "next/link";
import { Scale } from "lucide-react";
import { listPlays } from "@/server/plays";
import { parseGameTab } from "@/lib/game-detail-tabs";
import {
  deleteGameAction,
  deletePlayAction,
  linkExtensionAction,
  logPlayAction,
  toggleWishlistAction,
  unlinkExtensionAction,
} from "./actions";
import { setWishSettingsAction } from "@/app/(owner)/listes/actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerGameName } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerGameName(id);
  return { title: pageTitle(name ?? "Fiche du jeu", "Wishlist") };
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function WishlistGameDetailPage({
  params,
  searchParams,
}: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const activeTab = parseGameTab(sp.onglet);
  const game = await getGameById(id);
  if (!game) notFound();

  // Redirect cross-section : un jeu non-wishlist n'a pas sa place ici.
  if (!game.wishlist) redirect(`/library/${id}`);

  const isExtension = game.parentGameId !== null;

  // Chargements conditionnels — meme logique que /library/[id].
  const needPlays = activeTab === "parties";
  const needLinkable = activeTab === "jeu";
  const [playStats, playHistory, plays, linkableGames, owned] = await Promise.all([
    getGamePlayStats(id),
    getGamePlayHistory(id, needPlays ? 10 : 1),
    needPlays ? listPlays(id) : Promise.resolve([]),
    needLinkable
      ? isExtension
        ? listGamesLinkableAsParent(id)
        : listGamesLinkableAsExtension(id)
      : Promise.resolve([]),
    // Le garde-fou ne compare que des jeux de base, sur l'onglet du jeu.
    activeTab === "jeu" && !isExtension
      ? listGames({ wishlist: false })
      : Promise.resolve([]),
  ]);

  // « Tu as déjà 3 jeux de pose d'ouvriers » : à savoir avant d'acheter.
  const overlap = findOverlap(
    { ...game, rating: null },
    owned
      .filter((g) => g.parentGameId == null)
      .map((g) => ({ ...g, rating: g.personalNote?.rating ?? null })),
  );

  return (
    <GameDetailView
      game={game}
      playStats={playStats}
      playHistory={playHistory}
      plays={plays}
      logPlayAction={logPlayAction}
      deletePlayAction={deletePlayAction}
      backHref="/wishlist"
      backLabel="Retour à la wishlist"
      deleteAction={deleteGameAction}
      redirectAfterDelete="/wishlist"
      toggleWishlistAction={toggleWishlistAction}
      linkableGames={linkableGames}
      linkExtensionAction={linkExtensionAction}
      unlinkExtensionAction={unlinkExtensionAction}
      activeTab={activeTab}
      pathname={`/wishlist/${id}`}
      searchParams={sp}
      wishSettingsAction={setWishSettingsAction}
      notice={
        overlap ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm text-mustard-900 dark:border-mustard-300/35 dark:bg-mustard-300/10 dark:text-mustard-200">
            <Scale className="mt-0.5 size-4 shrink-0" aria-hidden />
            <div>
              <p className="font-medium">{overlapTitle(overlap)}</p>
              <p className="mt-0.5">
                {overlap.games.slice(0, 4).map((g, i) => (
                  <span key={g.id}>
                    {i > 0 ? ", " : ""}
                    <Link href={`/library/${g.id}`} className="underline underline-offset-2">
                      {g.name}
                    </Link>
                  </span>
                ))}
                {overlap.games.length > 4 ? ` et ${overlap.games.length - 4} autres` : ""}
                . À toi de voir s&apos;il apporte autre chose.
              </p>
            </div>
          </div>
        ) : undefined
      }
    />
  );
}
