// Chargement d'un guide côté INVITÉ, par le lien de première partie
// (/g/[code]/…). Le lien ne porte qu'un jeu et son guide : aucune soirée,
// aucun prénom. Lien inconnu, coupé, jeu parti, guide illisible ou sans
// étape gardée (première partie ou parcours de découverte) : « Ce guide n'est
// pas disponible », rendu par le serveur. Pas de notFound() ici : dans ce
// segment, Next ne renverrait qu'une coquille vide, remplie par le
// JavaScript du navigateur.
// Anti-hammering par lien, sans IP (RGPD).

import { GuestGuideUnavailable } from "@/components/rules-guide/guest-guide-unavailable";
import { RateLimited } from "@/components/shared/rate-limited";
import type { GuideFrame } from "@/components/rules-guide/guide-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { selectedEtapes, shareScope, type ShareScope } from "@/lib/rules-guide/premiere-partie";
import type { PremierePartieEtape } from "@/lib/validation/rules-guide";
import { getGuideByGuestCode } from "@/server/guide-share";

export type GuestGuide = {
  frame: GuideFrame;
  scope: ShareScope;
  etapes: PremierePartieEtape[];
  /** La page d'accueil du lien : la première partie. */
  home: string;
};

export async function loadGuestGuide(
  code: string,
): Promise<GuestGuide | { fallback: React.ReactNode }> {
  const home = `/g/${code}`;
  const rl = checkRateLimit(`guide-invite:${code}`, { limit: 300, windowMs: 60_000 });
  if (!rl.allowed) {
    return {
      fallback: <RateLimited retryAfterMs={rl.retryAfterMs} backHref={home} backLabel="La première partie" />,
    };
  }

  const result = await getGuideByGuestCode(code);
  const scope = result ? shareScope(result.guide) : null;
  if (!result || !scope) return { fallback: <GuestGuideUnavailable /> };
  const etapes = selectedEtapes(scope, result.etapes);
  if (etapes.length === 0) return { fallback: <GuestGuideUnavailable /> };

  return {
    frame: {
      guide: result.guide,
      gameName: result.gameName,
      base: `${home}/regles`,
      backHref: home,
      backLabel: "La première partie",
    },
    scope,
    etapes,
    home,
  };
}
