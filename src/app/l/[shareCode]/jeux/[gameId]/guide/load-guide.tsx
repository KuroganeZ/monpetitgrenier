// Chargement d'un guide des règles côté AMI, depuis la ludothèque partagée
// (/l/[shareCode]/jeux/[gameId]/guide/…).
//
// Même règle d'accès que la fiche partagée : lien de ludothèque valide, jeu
// pas cédé (vérifié dans le `where` de
// getRulesGuideForLibraryShare). Sinon 404.
// Anti-hammering par lien + jeu, sans IP (RGPD).

import { notFound } from "next/navigation";
import { RateLimited } from "@/components/shared/rate-limited";
import type { GuideFrame } from "@/components/rules-guide/guide-route";
import { checkRateLimit } from "@/lib/rate-limit";
import { resolveLibraryAccess } from "@/server/library-share";
import { getRulesGuideForLibraryShare } from "@/server/rules-guide";

export async function loadSharedLibraryGuide(
  shareCode: string,
  gameId: string,
): Promise<{ frame: GuideFrame } | { limited: React.ReactNode }> {
  const gameHref = `/l/${shareCode}/jeux/${gameId}`;
  const rl = checkRateLimit(`ludo-guide:${shareCode}:${gameId}`, {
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

  const result = await getRulesGuideForLibraryShare(shareCode, gameId);
  if (!result) notFound();
  const access = await resolveLibraryAccess(shareCode);
  if (!access) notFound();

  return {
    frame: {
      guide: result.guide,
      gameName: result.gameName,
      base: `${gameHref}/guide`,
      backHref: access.workspace ? `/l/${shareCode}/griotte/jeu/${gameId}` : `${gameHref}?onglet=regles`,
      backLabel: access.workspace ? "Retour Griotte" : "Retour au jeu",
      hasBottomNav: access.workspace,
    },
  };
}
