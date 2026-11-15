// La liste de cadeaux : la wishlist du propriétaire, pour ses proches,
// sans compte. Chacun réserve un jeu en donnant son prénom ; les autres
// le voient « déjà réservé » ; le propriétaire, lui, ne voit rien.
//
// S'il ouvre son propre lien en étant connecté, les réservations sont
// masquées (giftState → « hidden ») : la surprise tient même par
// curiosité.

import type { Metadata } from "next";
import { ExternalLink, EyeOff, Gift, Tag } from "lucide-react";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { GiftReserve } from "@/components/gifts/gift-reserve";
import { BoxThumb } from "@/components/lists/box-thumb";
import { EmptyState } from "@/components/shared/empty-state";
import { RateLimited } from "@/components/shared/rate-limited";
import { getGiftCookieId } from "@/lib/gift-cookie";
import { bggGameUrl, giftState, orderGifts } from "@/lib/gift-list";
import { formatDuration, formatPlayers, formatPrice } from "@/lib/format-game";
import { checkRateLimit } from "@/lib/rate-limit";
import { WISH_PRIORITY_LABELS } from "@/lib/wishes";
import { getGiftList } from "@/server/gift-list";
import { cancelGiftAction, reserveGiftAction } from "./actions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Liste de cadeaux — Mon Petit Grenier",
};

type Props = { params: Promise<{ shareCode: string }> };

export default async function GiftListPage({ params }: Props) {
  const { shareCode } = await params;

  const rl = checkRateLimit(`cadeaux-lecture:${shareCode}`, { limit: 300, windowMs: 60_000 });
  if (!rl.allowed) {
    return <RateLimited retryAfterMs={rl.retryAfterMs} backHref={`/cadeaux/${shareCode}`} backLabel="La liste" />;
  }

  const [list, session, cookieId] = await Promise.all([
    getGiftList(shareCode),
    auth(),
    getGiftCookieId(),
  ]);
  if (!list) notFound();

  const ownerViewing = Boolean(session?.user?.id);
  // Seul l'état calculé quitte cette fonction : ni prénom ni cookie d'un
  // autre proche n'arrive au navigateur.
  const gifts = orderGifts(
    list.games.map(({ giftReservation, ...game }) => ({
      game,
      state: giftState(giftReservation, cookieId, ownerViewing),
    })),
  );

  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-2">
        <h1 className="text-title">Des idées de cadeaux pour {list.ownerName}</h1>
        <p className="text-muted-foreground">
          Choisis un jeu et réserve-le : les autres verront qu&apos;il est
          pris, et {list.ownerName} ne saura pas lequel.
        </p>
      </div>

      {ownerViewing ? (
        <p className="flex items-start gap-2 rounded-xl border border-paper-edge bg-paper px-4 py-3 text-sm text-paper-foreground">
          <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden />
          Tu es connecté·e : c&apos;est ta liste. Les réservations te sont
          cachées pour garder la surprise.
        </p>
      ) : null}

      {gifts.length === 0 ? (
        <EmptyState
          icon={Gift}
          title="La liste est vide pour l'instant"
          description={`${list.ownerName} n'a pas encore noté d'envies. Repasse bientôt !`}
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
          {gifts.map(({ game, state }) => {
            const duration = formatDuration(game.durationMin, game.durationMax);
            const priority = game.personalNote?.wishPriority;
            const price = game.personalNote?.priceCents;
            return (
              <li
                key={game.id}
                data-testid="gift-item"
                className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <BoxThumb game={game} px={56} missing={state.kind === "taken"} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <h2 className="truncate font-semibold">{game.name}</h2>
                    {game.parentGame ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        Extension de {game.parentGame.name}
                      </span>
                    ) : null}
                    <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                      <span className="tabular-nums">
                        {formatPlayers(game.minPlayers, game.maxPlayers)} joueurs
                      </span>
                      {duration ? <span className="tabular-nums">{duration}</span> : null}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                      {priority ? (
                        <span className="font-semibold text-primary">
                          {WISH_PRIORITY_LABELS[priority]}
                        </span>
                      ) : null}
                      {price != null ? (
                        <span className="inline-flex items-center gap-1 text-foreground tabular-nums">
                          <Tag className="size-3" aria-hidden />~{formatPrice(price)}
                        </span>
                      ) : null}
                      {game.bggId != null ? (
                        <a
                          href={bggGameUrl(game.bggId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline underline-offset-2"
                          aria-label={`${game.name} sur BoardGameGeek (nouvel onglet)`}
                        >
                          BGG
                          <ExternalLink className="size-3" aria-hidden />
                        </a>
                      ) : null}
                    </span>
                  </div>
                </div>
                <GiftReserve
                  shareCode={shareCode}
                  gameId={game.id}
                  gameName={game.name}
                  state={state}
                  reserveAction={reserveGiftAction}
                  cancelAction={cancelGiftAction}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
