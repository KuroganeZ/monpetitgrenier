// Informations essentielles de choix et de préparation, directement visibles
// sur tous les onglets, côté propriétaire comme côté invité.
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { GameSessionTime } from "@/components/game/game-session-time";
import styles from "./game-detail.module.css";
import { bggGameUrl } from "@/lib/bgg-url";
import {
  formatBestPlayers,
  formatBggRating,
  formatDurationWords,
  formatLevel,
  formatPlayers,
} from "@/lib/format-game";

type FactsGame = {
  id: string;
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
  bggId?: number | null;
};

type Props = {
  game: FactsGame;
  /** Affiche le lieu de rangement — jamais côté invité. */
  showStorage?: boolean;
};

export function GameIdentityFacts({ game, compact = false }: { game: FactsGame; compact?: boolean }) {
  const idealAt = formatBestPlayers(game.bestPlayers);
  const duration = formatDurationWords(game.durationMin, game.durationMax);
  const level = formatLevel(game.complexity);

  return (
    <dl className={compact ? "grid grid-cols-2 gap-x-3 gap-y-2" : "grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-4 sm:gap-x-5 lg:grid-cols-2 xl:grid-cols-4"}>
      <Row label="Joueurs">
        {formatPlayers(game.minPlayers, game.maxPlayers).replace("–", " à ")}
        {idealAt ? (
          <span className="block text-xs font-semibold text-paper-accent">
            idéal à {idealAt}
          </span>
        ) : null}
      </Row>
      <Row label="Durée">{duration ?? <Unknown compact={compact} />}</Row>
      <Row label="Niveau">
        {level && game.complexity != null ? (
          <>
            {level}
            <Aside> · {game.complexity.toFixed(1).replace(".", ",")} sur 5</Aside>
          </>
        ) : <Unknown compact={compact} />}
      </Row>
      <Row label="Âge">
        {game.minAge != null ? `Dès ${game.minAge} ans` : <Unknown compact={compact} />}
      </Row>
    </dl>
  );
}

function TimingRows({ game }: { game: FactsGame }) {
  return (
    <>
      <Row label="Installation">
        {game.setupMinutes != null ? `${game.setupMinutes} min` : <Unknown />}
      </Row>
      <Row label="Explication">
        {game.explainMinutes != null ? `${game.explainMinutes} min` : <Unknown />}
      </Row>
    </>
  );
}

function BggRow({ game }: { game: FactsGame }) {
  return (
    <Row label="Note BGG">
      {game.bggRating != null ? (
        <>{formatBggRating(game.bggRating)}<Aside> sur 10</Aside></>
      ) : <Aside>Non renseignée</Aside>}
      {game.bggId != null ? (
        <a
          href={bggGameUrl(game.bggId)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 block w-fit rounded-sm text-xs font-medium text-paper-accent underline decoration-paper-accent/40 underline-offset-4 hover:decoration-paper-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Voir la fiche BGG
          <ExternalLink className="ml-1 inline size-3.5 align-[-2px]" aria-hidden />
          <span className="sr-only"> (nouvel onglet)</span>
        </a>
      ) : null}
    </Row>
  );
}

export function GamePreparationFacts({ game }: { game: FactsGame }) {
  return (
    <div className={styles.preparationGrid}>
      <dl className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2">
        <TimingRows game={game} />
      </dl>
      <GameSessionTime key={game.id} compact timing={{
        durationMin: game.durationMin, durationMax: game.durationMax,
        setupMinutes: game.setupMinutes, explainMinutes: game.explainMinutes,
      }} />
    </div>
  );
}

export function GameCollectionFacts({ game }: { game: FactsGame }) {
  return (
    <dl className="grid grid-cols-1 gap-3 border-t border-paper-edge pt-3 sm:grid-cols-2">
      <BggRow game={game} />
      {game.storageLocation ? (
        <Row label="Rangement">
          <Link href="/?sort=rangement&view=grid&status=owned" className="w-fit underline underline-offset-2 [overflow-wrap:anywhere]" title="Voir la ludothèque rangée par lieu">
            {game.storageLocation}
          </Link>
        </Row>
      ) : null}
    </dl>
  );
}

export function GameStatsBand({ game, showStorage = true }: Props) {
  return (
    <section
      aria-label="En bref"
      className="animate-fade-up rounded-2xl border border-paper-edge bg-paper p-4 text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)] sm:p-5 [animation-delay:120ms]"
    >
      <GameIdentityFacts game={game} />
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-paper-tint pt-4 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-2 xl:grid-cols-3">
        <TimingRows game={game} />
        <BggRow game={game} />
      </dl>
      <GameSessionTime key={game.id} timing={{
        durationMin: game.durationMin, durationMax: game.durationMax,
        setupMinutes: game.setupMinutes, explainMinutes: game.explainMinutes,
      }} />
      {showStorage && game.storageLocation ? (
        <dl className="mt-4 border-t border-paper-tint pt-4">
          <Row label="Rangement">
            <Link
              href="/?sort=rangement&view=grid&status=owned"
              className="w-fit underline underline-offset-2"
              title="Voir la ludothèque rangée par lieu"
            >
              {game.storageLocation}
            </Link>
          </Row>
        </dl>
      ) : null}
    </section>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-[11px] font-bold tracking-wider text-paper-muted uppercase">
        {label}
      </dt>
      <dd className="text-[15px] leading-snug font-semibold tabular-nums break-words">
        {children}
      </dd>
    </div>
  );
}

function Unknown({ compact = false }: { compact?: boolean }) {
  return <Aside>{compact ? <><span aria-hidden>—</span><span className="sr-only">À renseigner</span></> : "À renseigner"}</Aside>;
}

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
