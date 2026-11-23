// La fiche étiquetée d'un jeu : chaque fait sur sa ligne, son nom à
// gauche, sa valeur en toutes lettres à droite (« 2 à 4 · idéal à 4 »,
// « 1 h à 1 h 30 », « Expert · 3,8 sur 5 »).
//
// Avant, quatre cases de chiffres (« 2–4 », « 60–90 min », des points
// pour la complexité) qu'il fallait déchiffrer. La fiche se lit comme une
// notice. Sur papier clair dans les deux thèmes, comme les cartes de jeu.
//
// Reste hors onglets : « on est 5, ça rentre ? » se pose PENDANT qu'on lit
// les règles. Enfermer ces lignes dans un onglet forcerait un
// aller-retour permanent.

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { bggGameUrl } from "@/lib/price-search";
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

  return (
    <section
      aria-label="En bref"
      className="animate-fade-up rounded-2xl border border-paper-edge bg-paper px-4 py-1 text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)] [animation-delay:120ms]"
    >
      <dl className="grid sm:grid-cols-2 sm:gap-x-10">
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
        {game.bggId != null ? (
          // La fiche BGG, à un toucher : avis, variantes, vidéos, forum.
          <Row label="BGG">
            <a
              href={bggGameUrl(game.bggId)}
              target="_blank"
              rel="noopener noreferrer"
              // Du texte en ligne, pas une boîte flex : « 8,1 sur 10 · Voir
              // la fiche » doit se lire d'un bloc, pas en quatre morceaux.
              className="whitespace-nowrap text-paper-accent underline decoration-paper-accent/40 underline-offset-4 hover:decoration-paper-accent"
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
            {/* Mène à la ludothèque rangée par lieu : ce qu'il y a d'autre
                au même endroit. */}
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
    </section>
  );
}

/** Une ligne de la fiche : libellé discret à gauche, valeur à droite. */
function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-paper-tint py-3 last:border-b-0">
      <dt className="text-[11px] font-bold tracking-wider text-paper-muted uppercase">
        {label}
      </dt>
      <dd className="text-right text-[15px] leading-snug font-semibold tabular-nums">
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
