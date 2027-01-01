// Chargement d'un guide des règles côté PROPRIÉTAIRE (pages /library/[id]/guide/…).
//
// Guide absent ou illisible : on l'annonce clairement, avec le lien d'import,
// plutôt qu'une 404 — le jeu existe, c'est son guide qui manque.

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpenText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import type { GuideFrame } from "@/components/rules-guide/guide-route";
import { getGameById } from "@/server/games";
import { getRulesGuide } from "@/server/rules-guide";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {OwnerQuarantineNotice} from "@/components/rules-guide/owner-quarantine-notice";
import { isRulesBotConfigured } from "@/server/rules-bot";
import { getUpcomingNightYesForGame } from "@/server/nights";
import { hasContextFilters } from "@/lib/rules-guide/context";
import { nightHint } from "@/lib/rules-guide/party-hint";
import { setRulesGuideStatutAction } from "./actions";

export async function loadOwnerGuide(
  id: string,
): Promise<{ frame: GuideFrame } | { missing: React.ReactNode }> {
  const game = await getGameById(id);
  if (!game) notFound();

  if(await rawRulesQuarantined(id))return {missing:<><Link href={`/library/${id}?onglet=regles`} className="text-sm">Retour à la fiche</Link><OwnerQuarantineNotice gameId={id}/></>};
  const stored = await getRulesGuide(id);
  const ficheHref = `/library/${id}?onglet=regles`;
  if (!stored) {
    return {
      missing: (
        <div className="flex flex-col gap-5 py-4 lg:py-6">
          <Link
            href={ficheHref}
            className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Retour à la fiche
          </Link>
          <EmptyState
            icon={BookOpenText}
            title={`Pas encore de guide des règles pour ${game.name}`}
            description="Les guides se préparent à partir du livret, puis s'importent ici en JSON."
            action={
              <Link href={`/library/${id}/guide/importer`} className={buttonVariants()}>
                Importer un guide
              </Link>
            }
          />
        </div>
      ),
    };
  }

  // « Ta partie » : le nombre de joueurs de la prochaine soirée qui a ce
  // jeu au programme (dans les 2 jours). Seulement si le guide filtre.
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const night = hasContextFilters(stored.guide)
    ? await getUpcomingNightYesForGame(id, new Date())
    : null;

  return {
    frame: {
      guide: stored.guide,
      gameName: game.name,
      base: `/library/${id}/guide`,
      backHref: ficheHref,
      backLabel: "Retour à la fiche",
      manageHref: `/library/${id}/guide/importer`,
      guestShareHref: `/library/${id}/guide/partager`,
      statutAction: setRulesGuideStatutAction.bind(null, id),
      hasBottomNav: true,
      partyHint: night ? nightHint(night.title, night.yes) : null,
      // Une partie en cours de ce jeu sur ce téléphone (compteur de points).
      liveGameId: id,
      // Le propriétaire a l'app installée : tout le guide pour la table.
      keepOffline: true,
      // Griotte vit dans l'onglet Règles de la fiche.
      botHref:
        isRulesBotConfigured()
          ? `/library/${id}?onglet=regles#bot-regles`
          : undefined,
    },
  };
}
