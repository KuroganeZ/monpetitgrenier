// Barre d'onglets de la fiche jeu.
//
// Server Component : ce ne sont que des liens. Pas de "use client", pas de
// useState, pas de dépendance — la navigation par onglets fonctionne même
// sans JavaScript, et chaque onglet a sa propre URL partageable.
//
// Balisage : <nav> + aria-current="page", PAS role="tablist". Le rôle
// « tab » promettrait à un lecteur d'écran un panneau échangé sans
// changement de page et une navigation aux flèches ; ici l'URL change et
// le document est re-rendu par le serveur. C'est de la navigation, et
// aria-current est annoncé nativement (« page actuelle »). Même choix que
// la bottom-nav.

import { ViewTransition } from "react";
import Link from "next/link";
import { BookOpen, History, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  GAME_TAB_LABELS,
  buildTabHref,
  type GameTabKey,
} from "@/lib/game-detail-tabs";

const ICONS: Record<GameTabKey, React.ComponentType<{ className?: string }>> = {
  jeu: Info,
  regles: BookOpen,
  parties: History,
};

type Props = {
  /** Onglets à afficher, dans l'ordre. La fiche invité en passe moins. */
  tabs: readonly GameTabKey[];
  active: GameTabKey;
  /** Chemin de la page courante (les hrefs sont absolus, cf. buildTabHref). */
  pathname: string;
  /** searchParams courants — préservés dans chaque lien (aidMode…). */
  searchParams: Record<string, string | string[] | undefined>;
  /** Nombre de parties : badge sur l'onglet « Nos parties ». */
  playCount?: number;
  /** Un guide ou un livret existe : pastille sur « Règles ». */
  hasRulesBadge?: boolean;
  /** Classes en plus (animation d'arrivée de la fiche). */
  className?: string;
};

export function GameDetailTabs({
  tabs,
  active,
  pathname,
  searchParams,
  playCount = 0,
  hasRulesBadge = false,
  className,
}: Props) {
  // Un seul onglet ne mérite pas de barre : ce serait un mensonge
  // d'interface (rien à choisir).
  if (tabs.length < 2) return null;

  return (
    <nav
      aria-label="Sections de la fiche"
      // sticky : le journal et l'aide sont longs ; revenir aux autres
      // onglets depuis le bas ne doit pas demander de tout remonter.
      // z-30 pour passer sous la bottom-nav (z-50).
      className={cn(
        "sticky top-0 z-30 -mx-4 border-b bg-background/85 px-4 py-1 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-1.5",
        className,
      )}
    >
      <ul className="flex items-stretch gap-1">
        {tabs.map((key, index) => {
          const isActive = key === active;
          // Le sens du changement d'onglet : le panneau glisse depuis la
          // droite vers un onglet suivant, depuis la gauche vers un
          // précédent (cf. GameDetailView et globals.css, « Onglets »).
          const direction = index > tabs.indexOf(active) ? "tab-next" : "tab-prev";
          const Icon = ICONS[key];
          return (
            <li key={key} className="min-w-0 flex-1 sm:flex-none">
              <Link
                href={buildTabHref(pathname, searchParams, key)}
                // Conserve la position de défilement : sans ça, changer
                // d'onglet entre un panneau court et un panneau long
                // téléporte l'utilisateur.
                scroll={false}
                transitionTypes={isActive ? undefined : [direction]}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  // min-h-11 = 44px, seuil de confort tactile (on consulte
                  // debout, autour d'une table).
                  "relative isolate flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-sm font-medium transition sm:px-4",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  isActive
                    ? "text-mustard-900 dark:text-mustard-100"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted",
                )}
              >
                {/* Le surlignage de l'onglet actif glisse d'un onglet à
                    l'autre (même nom de View Transition des deux côtés). */}
                {isActive ? (
                  <ViewTransition name="game-tab-pill" share="tab-pill" default="none">
                    <span
                      aria-hidden
                      className="absolute inset-0 -z-10 rounded-lg bg-mustard-100 dark:bg-mustard-300/15"
                    />
                  </ViewTransition>
                ) : null}
                <Icon className="hidden size-4 shrink-0 sm:block" aria-hidden />
                <span className="truncate">{GAME_TAB_LABELS[key]}</span>

                {/* Badge de parties : masqué à 0 (un « 0 » décourage sans
                    informer) et sur les très petits écrans, où le libellé
                    prime. */}
                {key === "parties" && playCount > 0 ? (
                  <span
                    className={cn(
                      "hidden shrink-0 rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums min-[360px]:inline-block",
                      isActive
                        ? "bg-mustard-200 text-mustard-900 dark:bg-mustard-300/25 dark:text-mustard-50"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {playCount > 99 ? "99+" : playCount}
                    <span className="sr-only"> parties enregistrées</span>
                  </span>
                ) : null}

                {/* Pastille « une aide existe » : distingue une aide prête
                    d'une aide à créer, sans occuper de place. */}
                {key === "regles" && hasRulesBadge ? (
                  <span
                    aria-hidden
                    className="size-1.5 shrink-0 rounded-full bg-mustard-500"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
