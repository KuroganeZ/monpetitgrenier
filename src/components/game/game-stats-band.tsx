// Caractéristiques essentielles pour choisir un jeu, puis informations
// supplémentaires (BGG, installation et rangement) à déplier.
//
// La fiche se lit comme une notice, sur papier clair dans les deux thèmes.
//
// Reste hors onglets : « on est 5, ça rentre ? » se pose PENDANT qu'on lit
// les règles. Enfermer ces lignes dans un onglet forcerait un
// aller-retour permanent.

import Link from "next/link";
import { ChevronDown, ExternalLink } from "lucide-react";
import { bggGameUrl } from "@/lib/bgg-url";
import {
  formatBestPlayers,
  formatBggRating,
  formatDurationWords,
  formatLevel,
  formatPlayers,
} from "@/lib/format-game";

/** Les champs que lit la fiche : la fiche du propriétaire comme celle d'un
    invité les ont tous. */
type FactsGame = {
  minPlayers: number;
  maxPlayers: number;
  bestPlayers: number[];
  durationMin: number | null;
  durationMax: number | null;
  complexity: number | null;
  minAge: number | null;
  bggRating: number | null;
  setupMinutes: number | null;
  explainMinutes: number | null;
  storageLocation?: string | null;
  /** Identifiant BGG : la ligne « BoardGameGeek » mène à sa fiche. */
  bggId?: number | null;
};

type Props = {
  game: FactsGame;
  /** Affiche le lieu de rangement — jamais côté invité. */
  showStorage?: boolean;
};

export function GameStatsBand({ game, showStorage = true }: Props) {
  const idealAt = formatBestPlayers(game.bestPlayers);
  const duration = formatDurationWords(game.durationMin, game.durationMax);
  const level = formatLevel(game.complexity);
  const hasMore = game.bggId != null || game.bggRating != null ||
    game.setupMinutes != null || game.explainMinutes != null ||
    (showStorage && Boolean(game.storageLocation));

  return (
    <section
      aria-label="En bref"
      className="animate-fade-up rounded-2xl border border-paper-edge bg-paper px-3 text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)] sm:px-4 [animation-delay:120ms]"
    >
      <dl className="grid grid-cols-2 gap-x-3 py-1 sm:grid-cols-4 sm:gap-x-6 lg:grid-cols-2 xl:grid-cols-4">
        <Row label="Joueurs">
          {formatPlayers(game.minPlayers, game.maxPlayers).replace("–", " à ")}
          {idealAt ? (
            <span className="font-bold text-paper-accent">
              {" "}
              · idéal à {idealAt}
            </span>
          ) : null}
        </Row>
        {duration ? <Row label="Durée">{duration}</Row> : null}
        {level && game.complexity != null ? (
          <Row label="Niveau">
            {level}
            <Aside>
              {" "}
              · {game.complexity.toFixed(1).replace(".", ",")} sur 5
            </Aside>
          </Row>
        ) : null}
        {game.minAge != null ? (
          <Row label="Âge">Dès {game.minAge} ans</Row>
        ) : null}
      </dl>
      {hasMore ? (
        <details className="group border-t border-paper-tint">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-md text-sm font-medium text-paper-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            Autres informations
            <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" aria-hidden />
          </summary>
          <dl className="grid grid-cols-1 gap-x-6 pb-2 sm:grid-cols-2">
            {game.bggId != null ? (
              // La fiche BGG, à un toucher : avis, variantes, vidéos, forum.
              <Row label="BGG">
                <a
                  href={bggGameUrl(game.bggId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  // Du texte en ligne, pas une boîte flex : « 8,1 sur 10 · Voir
                  // la fiche » doit se lire d'un bloc, pas en quatre morceaux.
                  className="text-paper-accent underline decoration-paper-accent/40 underline-offset-4 hover:decoration-paper-accent"
                >
                  {game.bggRating != null
                    ? `${formatBggRating(game.bggRating)} sur 10 · `
                    : null}
                  Voir la fiche
                  <ExternalLink className="ml-1 inline size-3.5 align-[-2px]" aria-hidden />
                  <span className="sr-only">(nouvel onglet)</span>
                </a>
              </Row>
            ) : game.bggRating != null ? (
              <Row label="Note BGG">
                {formatBggRating(game.bggRating)}
                <Aside> sur 10</Aside>
              </Row>
            ) : null}
            {game.setupMinutes != null ? (
              <Row label="Installation">Environ {game.setupMinutes} min</Row>
            ) : null}
            {game.explainMinutes != null ? (
              <Row label="Explication">Environ {game.explainMinutes} min</Row>
            ) : null}
            {showStorage && game.storageLocation ? (
              <Row label="Rangement">
                <Link
                  href="/?sort=rangement&view=grid&status=owned"
                  className="underline underline-offset-2"
                  title="Voir la ludothèque rangée par lieu"
                >
                  {game.storageLocation}
                </Link>
              </Row>
            ) : null}
          </dl>
        </details>
      ) : null}
    </section>
  );
}

/** Une caractéristique : libellé discret et valeur lisible. */
function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 py-2">
      <dt className="text-[11px] font-bold tracking-wider text-paper-muted uppercase">
        {label}
      </dt>
      <dd className="text-[15px] leading-snug font-semibold tabular-nums break-words">
        {children}
      </dd>
    </div>
  );
}

/** Précision secondaire dans une valeur (« · 3,8 sur 5 »). */
function Aside({ children }: { children: React.ReactNode }) {
  return <span className="font-normal text-paper-muted">{children}</span>;
}

/** Une stat du bandeau : icône ambre + label discret + valeur nette. */
export function StatItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5">
      {icon}
      <div className="leading-tight">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}
