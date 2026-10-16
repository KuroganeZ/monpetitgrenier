// Bandeau de stats de la fiche jeu : joueurs, durée, complexité, âge, et
// les temps logistiques quand ils sont saisis.
//
// Reste hors onglets : « on est 5, ça rentre ? » se pose PENDANT qu'on lit
// les règles. Enfermer ces chiffres dans un onglet forcerait un
// aller-retour permanent.
//
// Le coût par partie est passé en `extraSlot` plutôt qu'intégré : c'est
// une donnée de curation dérivée du prix d'achat, qui n'a rien à faire
// dans la vue invité. En faire un slot rend l'omission structurelle.

import { Archive, Baby, BookOpen, Clock, PenLine, Star, Users } from "lucide-react";
import { ComplexityDots } from "@/components/game/complexity-dots";
import {
  formatBggRating,
  formatDuration,
  formatPlayersLong,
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

  return (
    <section className="animate-fade-up flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-card shadow-xs px-5 py-4 [animation-delay:120ms]">
      <StatItem
        icon={<Users className="size-4 text-mustard-600" />}
        label="Joueurs"
        value={formatPlayersLong(game.minPlayers, game.maxPlayers)}
      />
      <StatItem
        icon={<Clock className="size-4 text-mustard-600" />}
        label="Durée"
        value={duration ?? "—"}
      />
      <StatItem
        icon={<PenLine className="size-4 text-mustard-600" />}
        label="Complexité"
        value={
          game.complexity != null ? (
            <span className="inline-flex items-center gap-1.5">
              {complexityLabel(game.complexity)}
              <ComplexityDots value={game.complexity} />
            </span>
          ) : (
            "—"
          )
        }
      />
      <StatItem
        icon={<Baby className="size-4 text-mustard-600" />}
        label="Âge"
        value={game.minAge != null ? `${game.minAge}+` : "—"}
      />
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
    </section>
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
        <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <p className="text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}
