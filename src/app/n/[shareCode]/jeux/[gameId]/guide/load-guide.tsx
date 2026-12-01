// Chargement d'un guide des règles côté INVITÉ de soirée
// (/n/[shareCode]/jeux/[gameId]/guide/…).
//
// Même règle d'accès que la fiche invité : le jeu doit être proposé à la
// soirée de ce shareCode (vérifié dans le `where` de getRulesGuideForGuest).
// Sinon 404 — impossible d'énumérer la collection avec un lien de soirée.
// Anti-hammering par lien + jeu, sans IP (RGPD) : quota partagé par la tablée.

import { notFound } from "next/navigation";
import { RateLimited } from "@/components/shared/rate-limited";
import type { GuideFrame } from "@/components/rules-guide/guide-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { getRulesGuideForGuest } from "@/server/rules-guide";
import { getGuestKnownState, getNightYesForGuest } from "@/server/nights";
import { getCurrentParticipant } from "@/server/participants";
import { toggleKnownAction } from "../../../actions";
import { hasContextFilters } from "@/lib/rules-guide/context";
import { nightHint } from "@/lib/rules-guide/party-hint";

export async function loadGuestGuide(
  shareCode: string,
  gameId: string,
): Promise<{ frame: GuideFrame } | { limited: React.ReactNode }> {
  const gameHref = `/n/${shareCode}/jeux/${gameId}`;
  const rl = checkRateLimit(`guide:${shareCode}:${gameId}`, {
    limit: 300,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return {
      limited: (
        <RateLimited retryAfterMs={rl.retryAfterMs} backHref={gameHref} backLabel="Retour au jeu" />
      ),
    };
  }

  const result = await getRulesGuideForGuest(shareCode, gameId);
  if (!result) notFound();

  // « Ta partie » : les « oui » de la soirée, plus l'organisateur.
  const night = hasContextFilters(result.guide) ? await getNightYesForGuest(shareCode) : null;
  // Au bout du chemin, l'invité inscrit peut dire qu'il connaît les règles.
  const me = await getCurrentParticipant(shareCode);
  const known = me ? await getGuestKnownState(shareCode, gameId, me.id) : null;

  return {
    frame: {
      guide: result.guide,
      gameName: result.gameName,
      base: `${gameHref}/guide`,
      backHref: `${gameHref}?onglet=regles`,
      backLabel: "Retour au jeu",
      partyHint: night ? nightHint(night.title, night.yes) : null,
      knownRules: known
        ? { known: known.known, toggle: toggleKnownAction.bind(null, shareCode, known.nightGameId) }
        : null,
    },
  };
}
