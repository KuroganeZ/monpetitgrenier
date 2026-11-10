// Bandeau de stats de la fiche jeu : les quatre faits qui décident d'une
// partie (joueurs, durée, complexité, âge) en cases, puis une ligne
// discrète pour le reste (note BGG, installation, explication, rangement).
//
// Reste hors onglets : « on est 5, ça rentre ? » se pose PENDANT qu'on lit
// les règles. Enfermer ces chiffres dans un onglet forcerait un
// aller-retour permanent.
//
// Quatre cases de même largeur plutôt qu'une ligne qui s'enroule : les
// chiffres se comparent d'un coup d'œil, et rien ne saute à la ligne au
// hasard de la longueur d'un libellé.
//
// Le coût par partie est passé en `extraSlot` plutôt qu'intégré : c'est
// une donnée de curation dérivée du prix d'achat, qui n'a rien à faire
// dans la vue invité. En faire un slot rend l'omission structurelle.

import { Archive, Baby, BookOpen, Clock, PenLine, Star, Users } from "lucide-react";
import { ComplexityDots } from "@/components/game/complexity-dots";
import {
  formatBggRating,
  formatDuration,
  formatPlayers,
} from "@/lib/format-game";
import type { GameWithNote } from "@/server/games";

/** Complexité en mots — mêmes bandes que le sélecteur « Ce soir ? ». */
function complexityLabel(c: number): string {
  if (c <= 2) return "Léger";
  if (c <= 3) return "Familial +";
  return "Expert";
}

type Props = {
  game: GameWithNote;
  /** Affiche le lieu de rangement — jamais côté invité. */
  showStorage?: boolean;
  /** Stat supplémentaire en fin de bandeau (coût par partie). */
  extraSlot?: React.ReactNode;
};

export function GameStatsBand({
  game,
  showStorage = true,
  extraSlot,
}: Props) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const hasSecondary =
    game.bggRating != null ||
    game.setupMinutes != null ||
    game.explainMinutes != null ||
    (showStorage && game.storageLocation != null) ||
    extraSlot != null;

  return (
    <section
      aria-label="En bref"
      className="animate-fade-up rounded-xl bg-card shadow-paper [animation-delay:120ms]"
    >
      <dl className="grid grid-cols-4 divide-x divide-border py-3">
        <Fact
          icon={<Users className="size-4" />}
          label="Joueurs"
          value={formatPlayers(game.minPlayers, game.maxPlayers)}
        />
        <Fact
          icon={<Clock className="size-4" />}
          label="Durée"
          value={
            duration ? (
              // « 60–120 min » passait sur deux lignes au téléphone : le
              // nombre reste d'un bloc, l'unité se range dessous, comme
              // les points sous la complexité.
              <span className="flex flex-col items-center gap-1">
                <span className="whitespace-nowrap">
                  {duration.replace(/ min$/, "")}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  min
                </span>
              </span>
            ) : (
              "—"
            )
          }
        />
        <Fact
          icon={<PenLine className="size-4" />}
          label="Complexité"
          value={
            game.complexity != null ? (
              <span className="flex flex-col items-center gap-1">
                {complexityLabel(game.complexity)}
                <ComplexityDots value={game.complexity} />
              </span>
            ) : (
              "—"
            )
          }
        />
        <Fact
          icon={<Baby className="size-4" />}
          label="Âge"
          value={game.minAge != null ? `${game.minAge}+` : "—"}
        />
      </dl>
      {hasSecondary ? (
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t px-5 py-3 sm:justify-start">
          {game.bggRating != null ? (
            <StatItem
              icon={<Star className="size-4 text-mustard-600" />}
              label="Note BGG"
              value={
                <>
                  {formatBggRating(game.bggRating)}
                  <span className="font-normal text-muted-foreground"> / 10</span>
                </>
              }
            />
          ) : null}
          {game.setupMinutes != null ? (
            <StatItem
              icon={<Clock className="size-4 text-mustard-600" />}
              label="Installation"
              value={`~${game.setupMinutes} min`}
            />
          ) : null}
          {game.explainMinutes != null ? (
            <StatItem
              icon={<BookOpen className="size-4 text-mustard-600" />}
              label="Explication"
              value={`~${game.explainMinutes} min`}
            />
          ) : null}
          {showStorage && game.storageLocation ? (
            <StatItem
              icon={<Archive className="size-4 text-mustard-600" />}
              label="Rangement"
              value={game.storageLocation}
            />
          ) : null}
          {extraSlot}
        </div>
      ) : null}
    </section>
  );
}

/** Une case du bandeau : petit libellé, grosse valeur, centrés. */
function Fact({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 px-1.5 text-center">
      <dt className="flex items-center gap-1 text-xs uppercase tracking-wide text-muted-foreground">
        <span className="hidden text-mustard-600 min-[400px]:inline" aria-hidden>
          {icon}
        </span>
        {label}
      </dt>
      <dd className="text-base font-semibold leading-tight tabular-nums text-balance sm:text-lg">
        {value}
      </dd>
    </div>
  );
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
