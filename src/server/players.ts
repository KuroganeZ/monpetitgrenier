// Accès serveur au carnet d'amis et aux scores de partie.
// Seul module autorisé à toucher Prisma pour Player et PlayScore.

import "server-only";
import { Prisma } from "@prisma/client";
import type { PlayContext, ScoreDirection } from "@prisma/client";
import { db } from "@/lib/db";
import type { SharedPlay } from "@/lib/tablemates";
import { randomUUID } from "node:crypto";
import { journalKey } from "@/lib/play-journal";
import { normalizePlayerName } from "@/lib/player-name";
import {
  currentStreak,
  initialsFor,
  monthChampion,
  nextFreeLook,
  soloInitial,
  type AvatarColorKey,
  type PlayerLook,
} from "@/lib/player-look";
import { deriveWinners } from "@/lib/score";
import type { PlayerTable } from "@/lib/player-picks";
import { friendGames, type FriendGame } from "@/lib/player-stats";
import { pickRecords, type BestScore } from "@/lib/play-picker";

export type PlayerSummary = {
  id: string;
  name: string;
  playCount: number;
  winCount: number;
  lastPlayedAt: Date | null;
};

/** Le carnet, du plus présent au moins présent. */
export async function listPlayers(): Promise<PlayerSummary[]> {
  const players = await db.player.findMany({
    select: {
      id: true,
      name: true,
      scores: {
        select: { won: true, play: { select: { playedAt: true } } },
      },
    },
    orderBy: { name: "asc" },
  });

  return players
    .map((p) => ({
      id: p.id,
      name: p.name,
      playCount: p.scores.length,
      winCount: p.scores.filter((s) => s.won).length,
      lastPlayedAt: p.scores.reduce<Date | null>((acc, s) => {
        const d = s.play.playedAt;
        return acc == null || d > acc ? d : acc;
      }, null),
    }))
    .sort((a, b) => b.playCount - a.playCount || a.name.localeCompare(b.name));
}

/** Les prénoms du carnet, par ordre alphabétique (suggestions de saisie). */
export async function listPlayerNames(): Promise<string[]> {
  const players = await db.player.findMany({
    select: { name: true },
    orderBy: { name: "asc" },
  });
  return players.map((p) => p.name);
}

/**
 * Retrouve un ami par son prénom, ou l'ajoute au carnet.
 *
 * L'unicité est portée par `nameKey` en base, pas par une vérification
 * préalable : deux appels simultanés avec « Marc » produiraient sinon deux
 * lignes. On tente l'insertion et on rattrape P2002 — c'est la contrainte
 * qui tranche, pas un `findFirst` qui aurait pu être doublé entre-temps.
 */
export async function findOrCreatePlayer(
  name: string,
  client: Prisma.TransactionClient = db,
): Promise<{ id: string }> {
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("Un prénom est nécessaire.");
  const nameKey = normalizePlayerName(trimmed);

  const existing = await client.player.findUnique({
    where: { nameKey },
    select: { id: true },
  });
  if (existing) return existing;

  // Un jeton à lui dès l'arrivée : le premier couple dé + couleur libre.
  const used = await client.player.findMany({
    select: { avatarDie: true, avatarColor: true },
  });
  const look = nextFreeLook(
    used.map((u) => ({ die: u.avatarDie, color: u.avatarColor })),
  );

  try {
    return await client.player.create({
      data: {
        name: trimmed,
        nameKey,
        avatarDie: look?.die ?? null,
        avatarColor: look?.color ?? null,
      },
      select: { id: true },
    });
  } catch (err) {
    if (client === db &&
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      // Course perdue : quelqu'un vient de créer le même. On relit.
      const won = await client.player.findUnique({
        where: { nameKey },
        select: { id: true },
      });
      if (won) return won;
      // Sinon c'est le jeton qui a été pris entre-temps : on crée l'ami
      // sans jeton, il se choisira sur sa fiche.
      return client.player.create({
        data: { name: trimmed, nameKey },
        select: { id: true },
      });
    }
    throw err;
  }
}

/** Ce jeton (dé + couleur) est déjà celui d'un autre ami. */
export class PlayerLookTakenError extends Error {
  constructor(readonly other: { name: string }) {
    super(`${other.name} a déjà ce jeton.`);
  }
}

/** Donne son jeton à un ami : un dé et une couleur que personne d'autre n'a. */
export async function setPlayerLook(
  id: string,
  look: { die: number; color: AvatarColorKey },
): Promise<void> {
  const other = await db.player.findFirst({
    where: { avatarDie: look.die, avatarColor: look.color, id: { not: id } },
    select: { name: true },
  });
  if (other) throw new PlayerLookTakenError(other);
  try {
    await db.player.update({
      where: { id },
      data: { avatarDie: look.die, avatarColor: look.color },
    });
  } catch (err) {
    // Course perdue : l'index unique tranche.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new PlayerLookTakenError({ name: "Un autre ami" });
    }
    throw err;
  }
}

/**
 * Ce que les avatars savent de chaque ami du carnet, par prénom normalisé :
 * son jeton, son initiale, et ses signes du moment (couronne du champion
 * du mois, série de victoires). Une seule requête, pour toute l'app du
 * propriétaire (cf. components/player/player-looks.tsx).
 */
export async function getPlayerLooks(
  now: Date,
): Promise<Record<string, PlayerLook & { id: string; name: string }>> {
  const players = await db.player.findMany({
    select: {
      id: true,
      name: true,
      nameKey: true,
      avatarDie: true,
      avatarColor: true,
      scores: {
        select: { won: true, play: { select: { playedAt: true } } },
      },
    },
  });
  const withResults = players.map((p) => ({
    ...p,
    results: p.scores.map((s) => ({ won: s.won, playedAt: s.play.playedAt })),
  }));
  const initials = initialsFor(players.map((p) => p.name));
  const champion = monthChampion(withResults, now);
  return Object.fromEntries(
    withResults.map((p) => [
      p.nameKey,
      {
        id: p.id,
        name: p.name,
        die: p.avatarDie,
        color: p.avatarColor,
        initial: initials.get(p.nameKey) ?? soloInitial(p.name),
        crown: p.id === champion,
        streak: currentStreak(p.results),
      },
    ]),
  );
}

/**
 * Le prénom demandé appartient déjà à un autre ami.
 *
 * Erreur typée plutôt qu'un message : l'action en fait une invitation à
 * FUSIONNER. Renommer « Chloe » en « Chloé » alors que « Chloé » existe,
 * c'est presque toujours découvrir un doublon.
 */
export class PlayerNameTakenError extends Error {
  constructor(readonly other: { id: string; name: string }) {
    super(`Le prénom « ${other.name} » est déjà dans le carnet.`);
  }
}

/** Renomme un ami. La clé de comparaison suit le nouveau prénom. */
export async function renamePlayer(id: string, name: string, client: Prisma.TransactionClient = db): Promise<void> {
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("Un prénom est nécessaire.");
  const nameKey = normalizePlayerName(trimmed);

  // « chloe » → « Chloé » garde la même clé : c'est une correction
  // d'écriture, pas un conflit. On ne cherche que chez les AUTRES.
  const other = await client.player.findFirst({
    where: { nameKey, id: { not: id } },
    select: { id: true, name: true },
  });
  if (other) throw new PlayerNameTakenError(other);

  try {
    await client.player.update({
      where: { id },
      data: { name: trimmed, nameKey },
    });
  } catch (err) {
    // Course perdue entre la lecture et l'écriture : c'est la contrainte
    // qui tranche, comme dans findOrCreatePlayer.
    if (client === db &&
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const taken = await client.player.findUnique({
        where: { nameKey },
        select: { id: true, name: true },
      });
      if (taken) throw new PlayerNameTakenError(taken);
    }
    throw err;
  }
}

/** La fusion est impossible : les deux fiches se sont croisées à table. */
export class PlayerMergeConflictError extends Error {
  constructor(readonly sharedPlays: number) {
    super("Ces deux amis ont joué ensemble.");
  }
}

/**
 * Fusionne un doublon (`sourceId`) dans la fiche qui reste (`targetId`).
 *
 * Tout ce qui pointait vers le doublon est déplacé : ses scores, et sa
 * présence aux soirées. Les victoires STOCKÉES suivent telles quelles —
 * elles ont été gagnées, on ne les recalcule pas.
 *
 * Transaction : une fusion à moitié faite laisserait des scores répartis
 * sur deux fiches, sans rien pour dire lesquelles allaient ensemble.
 */
export async function mergePlayers(
  sourceId: string,
  targetId: string,
): Promise<void> {
  await db.$transaction(async (tx) => {
    // Lue DANS la transaction : une partie saisie entre la vérification et
    // le déplacement ferait sinon échouer l'updateMany sur la contrainte.
    const sharedPlays = await tx.playScore.count({
      where: {
        playerId: sourceId,
        play: { scores: { some: { playerId: targetId } } },
      },
    });
    if (sharedPlays > 0) throw new PlayerMergeConflictError(sharedPlays);

    await tx.playScore.updateMany({
      where: { playerId: sourceId },
      data: { playerId: targetId },
    });
    await tx.participant.updateMany({
      where: { playerId: sourceId },
      data: { playerId: targetId },
    });
    // Ses prêts (en cours et rendus) suivent : sinon la suppression de la
    // fiche (Cascade) les emporterait.
    await tx.loan.updateMany({
      where: { playerId: sourceId },
      data: { playerId: targetId },
    });
    await tx.player.delete({ where: { id: sourceId } });
  });
}

export type PlayerDetail = {
  tables: SharedPlay[];
  id: string;
  name: string;
  playCount: number;
  winCount: number;
  lastPlayedAt: Date | null;
  /** Soirées où il a dit oui (invité rattaché à cette fiche). */
  nightCount: number;
  /** Le jeu qu'il a le plus sorti, s'il en a un net. */
  favoriteGame: { id: string; name: string; count: number } | null;
  /** Tous ses jeux, du plus joué au moins joué (cf. friendGames). */
  games: FriendGame[];
  recentPlays: {
    playId: string;
    playedAt: Date;
    score: number | null;
    won: boolean;
    game: { id: string; name: string; thumbnailUrl: string | null };
  }[];
};

/** Nombre de parties affichées sur la fiche d'un ami. */
const RECENT_PLAYS = 15;

/**
 * La fiche d'un ami.
 *
 * Un seul aller en base : un ami d'une soirée jeux cumule au plus quelques
 * centaines de parties. Charger ses scores et compter en mémoire est plus
 * lisible qu'un groupBy, et ce n'est pas là que l'app ralentira.
 */
export async function getPlayerDetail(
  id: string,
): Promise<PlayerDetail | null> {
  const player = await db.player.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      participants: { where: { rsvp: "YES" }, select: { nightId: true } },
      scores: {
        orderBy: { play: { playedAt: "desc" } },
        select: {
          score: true,
          won: true,
          play: {
            select: {
              id: true,
              playedAt: true,
              scores: { select: { playerId: true, won: true, score: true } },
              game: {
                select: {
                  id: true,
                  name: true,
                  journalKey: true,
                  imageUrl: true,
                  thumbnailUrl: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!player) return null;

  const byGame = new Map<string, { id: string; name: string; count: number }>();
  for (const s of player.scores) {
    const g = s.play.game;
    const entry = byGame.get(g.id) ?? { id: g.id, name: g.name, count: 0 };
    entry.count += 1;
    byGame.set(g.id, entry);
  }
  const ranked = [...byGame.values()].sort((a, b) => b.count - a.count);
  // « Jeu préféré » après une seule partie, ou à égalité avec un autre,
  // serait une affirmation que rien ne soutient.
  const top = ranked[0];
  const favoriteGame =
    top && top.count >= 2 && (ranked[1]?.count ?? 0) < top.count ? top : null;

  return {
    id: player.id,
    name: player.name,
    playCount: player.scores.length,
    winCount: player.scores.filter((s) => s.won).length,
    lastPlayedAt: player.scores[0]?.play.playedAt ?? null,
    nightCount: new Set(player.participants.map((p) => p.nightId)).size,
    favoriteGame,
    games: friendGames(
      player.scores.map((s) => ({ won: s.won, game: s.play.game })),
    ),
    tables: player.scores.map(({ play }) => ({
      id: play.id, playedAt: play.playedAt, gameId: play.game.id,
      name: play.game.name, outside: play.game.journalKey !== null, scores: play.scores,
    })),
    recentPlays: player.scores.slice(0, RECENT_PLAYS).map((s) => ({
      playId: s.play.id,
      playedAt: s.play.playedAt,
      score: s.score,
      won: s.won,
      game: s.play.game,
    })),
  };
}

/** L'ami a encore un jeu en main : on ne l'efface pas du carnet. */
export class PlayerHasLoanError extends Error {
  constructor(
    readonly gameName: string,
    readonly playerName: string,
  ) {
    super(`« ${gameName} » est encore chez ${playerName}.`);
  }
}

/**
 * Retire quelqu'un du carnet.
 *
 * Ses scores partent avec lui (Cascade) mais pas sa présence aux soirées
 * passées : Participant.playerId passe à null (SetNull). La soirée a bien
 * eu lieu, avec lui — l'effacer serait réécrire l'histoire.
 *
 * Ses prêts rendus partent aussi (Cascade). Un prêt EN COURS bloque : le
 * jeu disparaîtrait de « Prêts » alors qu'il n'est pas revenu.
 */
export async function deletePlayer(id: string): Promise<void> {
  const active = await db.loan.findFirst({
    where: { playerId: id, returnedAt: null },
    select: {
      game: { select: { name: true } },
      player: { select: { name: true } },
    },
  });
  if (active) {
    throw new PlayerHasLoanError(active.game.name, active.player.name);
  }
  await db.player.delete({ where: { id } });
}

/** Rattache un invité d'une soirée à un ami du carnet (ou détache si null). */
export async function linkParticipantToPlayer(
  participantId: string,
  playerId: string | null,
): Promise<void> {
  await db.participant.update({
    where: { id: participantId },
    data: { playerId },
  });
}

/**
 * Les joueurs de la dernière partie de ce jeu — « les 4 de la dernière fois ».
 *
 * C'est le pré-remplissage qui rend la saisie rapide : tes soirées, ce sont
 * largement les mêmes personnes. Retombe sur les amis les plus fréquents du
 * carnet si ce jeu n'a jamais été joué, pour ne pas afficher une liste vide
 * au premier usage.
 */
export async function suggestPlayersForGame(
  gameId: string,
): Promise<{ id: string; name: string }[]> {
  const lastPlay = await db.play.findFirst({
    where: { gameId, scores: { some: {} } },
    // Une partie saisie après coup n'a qu'une date : à égalité le même soir,
    // c'est la dernière enregistrée qui compte (la revanche en dépend).
    orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
    select: {
      scores: {
        select: { player: { select: { id: true, name: true } } },
      },
    },
  });

  if (lastPlay && lastPlay.scores.length > 0) {
    return lastPlay.scores.map((s) => s.player);
  }

  const frequent = await listPlayers();
  return frequent.slice(0, 4).map((p) => ({ id: p.id, name: p.name }));
}

export type GameRecord = {
  playerName: string;
  score: number;
  playedAt: Date;
};

/**
 * Le record sur un jeu : meilleur score jamais saisi, et par qui.
 *
 * C'est ce qui donne une raison de saisir les scores. Jusqu'ici
 * NightGamePlayerScore était écrit à chaque soirée et relu nulle part —
 * ni le classement ni la fiche jeu ne s'en servaient.
 *
 * Renvoie null pour un jeu coopératif : un « record » y voudrait dire
 * quelque chose de faux.
 */
export async function getGameRecord(
  gameId: string,
  direction: ScoreDirection,
): Promise<GameRecord | null> {
  if (direction === "COOP") return null;

  const best = await db.playScore.findFirst({
    where: { play: { gameId }, score: { not: null } },
    orderBy: [
      { score: direction === "LOWEST" ? "asc" : "desc" },
      { play: { playedAt: "asc" } },
    ],
    select: {
      score: true,
      player: { select: { name: true } },
      play: { select: { playedAt: true } },
    },
  });

  if (!best || best.score == null) return null;
  return {
    playerName: best.player.name,
    score: best.score,
    playedAt: best.play.playedAt,
  };
}

/**
 * Le record de chaque jeu, pour toute la collection d'un coup (l'écran
 * « Une partie » l'affiche sur chaque ligne). Une seule requête plutôt
 * qu'un getGameRecord par jeu : toutes les lignes de score chiffrées, puis
 * le tri en JS (lib/play-picker). Volume perso faible : quelques centaines
 * de lignes.
 */
export async function getBestScores(): Promise<Map<string, BestScore>> {
  const rows = await db.playScore.findMany({
    where: { score: { not: null }, play: { game: { scoreDirection: { not: "COOP" } } } },
    select: {
      score: true,
      player: { select: { name: true } },
      play: { select: { gameId: true, playedAt: true, game: { select: { scoreDirection: true } } } },
    },
  });
  const directions = new Map<string, ScoreDirection>();
  for (const r of rows) directions.set(r.play.gameId, r.play.game.scoreDirection);
  return pickRecords(
    rows.map((r) => ({
      gameId: r.play.gameId,
      score: r.score ?? 0,
      playedAt: r.play.playedAt,
      playerName: r.player.name,
    })),
    directions,
  );
}

export type ScoreLine = { playerId: string; score: number | null };

/**
 * Enregistre une partie terminée avec ses scores.
 *
 * Le vainqueur est DÉDUIT du sens de victoire du jeu, puis stocké sur
 * chaque ligne. Stocké et pas recalculé : corriger le sens de victoire
 * d'un jeu dans deux ans ne doit pas réattribuer les victoires passées.
 *
 * Transaction : une partie sans ses scores, ou des scores sans leur partie,
 * n'ont aucun sens — surtout pour une base qui sert de journal.
 */
export async function createPlayWithScores(input: {
  outsideTitle?: string;
  memory?: string;
  durationSeconds?: number;
  roundCount?: number;
  gameId: string;
  playedAt: Date;
  context: PlayContext;
  nightId?: string | null;
  direction: ScoreDirection;
  lines: ScoreLine[];
  coopWon?: boolean;
}, client?: Prisma.TransactionClient): Promise<{ id: string }> {
  const winners = new Set(
    deriveWinners(input.lines, input.direction, input.coopWon ?? false),
  );

  const run = async (tx: Prisma.TransactionClient) => {
    // Une annulation ou un échec ne laisse jamais de boîte fictive dans
    // la collection. La clé unique rattache les prochaines parties au jeu.
    const title = input.outsideTitle;
    const game = title ? await tx.game.upsert({
      where: { journalKey: journalKey(title) },
      create: {
        name: title, journalKey: journalKey(title), slug: "journal-" + randomUUID(),
        partedAt: new Date(), scoreDirection: input.direction,
        // Valeurs techniques obligatoires, jamais affichées comme règle du jeu.
        minPlayers: input.lines.length, maxPlayers: input.lines.length,
      },
      update: { scoreDirection: input.direction },
      select: { id: true },
    }) : null;
    const play = await tx.play.create({
      data: {
        gameId: game?.id ?? input.gameId,
        memory: input.memory || null,
        durationSeconds: input.durationSeconds,
        roundCount: input.roundCount,
        playedAt: input.playedAt,
        context: input.context,
        nightId: input.nightId ?? null,
        playersCount: input.lines.length > 0 ? input.lines.length : null,
      },
      select: { id: true },
    });

    if (input.lines.length > 0) {
      await tx.playScore.createMany({
        data: input.lines.map((l) => ({
          playId: play.id,
          playerId: l.playerId,
          score: l.score,
          won: winners.has(l.playerId),
        })),
      });
    }

    return play;
  };
  return client ? run(client) : db.$transaction(run);
}

/** Détail des scores d'une partie, pour l'afficher après coup. */
export async function getPlayScores(playId: string) {
  return db.playScore.findMany({
    where: { playId },
    select: {
      score: true,
      won: true,
      player: { select: { id: true, name: true } },
    },
  });
}

/** Le carnet et les tablées récentes, pour choisir les joueurs d'une partie. */
export type PlayerPicks = {
  /** Tous les amis du carnet, les plus fréquents d'abord. */
  known: string[];
  /** Les joueurs des dernières tablées : dernière partie (ce jeu, puis n'importe lequel), dernière soirée. */
  tables: PlayerTable[];
};

const SHORT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Paris",
});

/**
 * De quoi remplir une partie sans taper : le carnet entier, et les
 * tablées récentes. Le tri des doublons se fait côté écran
 * (distinctTables), qui sait aussi qui est déjà en place.
 */
export async function getPlayerPicks(gameId: string, now = new Date()): Promise<PlayerPicks> {
  const playSelect = {
    game: { select: { name: true } },
    scores: { select: { player: { select: { name: true } } } },
  } as const;
  const [players, lastOfGame, lastAny, night] = await Promise.all([
    listPlayers(),
    db.play.findFirst({
      where: { gameId, scores: { some: {} } },
      orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
      select: playSelect,
    }),
    db.play.findFirst({
      where: { gameId: { not: gameId }, scores: { some: {} } },
      orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
      select: playSelect,
    }),
    // La dernière soirée commencée (ou qui commence dans la soirée) : ses
    // présents sont souvent ceux autour de la table.
    db.night.findFirst({
      where: { datePending: false, date: { lte: new Date(now.getTime() + 12 * 3_600_000) } },
      orderBy: { date: "desc" },
      select: { date: true, participants: { where: { rsvp: "YES" }, select: { name: true } } },
    }),
  ]);

  const tables: PlayerTable[] = [];
  if (lastOfGame) {
    tables.push({ label: "Dernière partie de ce jeu", names: lastOfGame.scores.map((s) => s.player.name) });
  }
  if (lastAny) {
    tables.push({ label: `Dernière partie · ${lastAny.game.name}`, names: lastAny.scores.map((s) => s.player.name) });
  }
  if (night) {
    tables.push({ label: `Soirée du ${SHORT_DATE.format(night.date)}`, names: night.participants.map((p) => p.name) });
  }
  return { known: players.map((p) => p.name), tables };
}
