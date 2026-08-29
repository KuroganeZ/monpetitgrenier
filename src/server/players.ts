// Accès serveur au carnet d'amis et aux scores de partie.
// Seul module autorisé à toucher Prisma pour Player et PlayScore.

import "server-only";
import { Prisma } from "@prisma/client";
import type { PlayContext, ScoreDirection } from "@prisma/client";
import { db } from "@/lib/db";
import { normalizePlayerName } from "@/lib/player-name";
import { deriveWinners } from "@/lib/score";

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

/**
 * Retrouve un ami par son prénom, ou l'ajoute au carnet.
 *
 * L'unicité est portée par `nameKey` en base, pas par une vérification
 * préalable : deux appels simultanés avec « Marc » produiraient sinon deux
 * lignes. On tente l'insertion et on rattrape P2002 — c'est la contrainte
 * qui tranche, pas un `findFirst` qui aurait pu être doublé entre-temps.
 */
export async function findOrCreatePlayer(name: string): Promise<{ id: string }> {
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("Un prénom est nécessaire.");
  const nameKey = normalizePlayerName(trimmed);

  const existing = await db.player.findUnique({
    where: { nameKey },
    select: { id: true },
  });
  if (existing) return existing;

  try {
    return await db.player.create({
      data: { name: trimmed, nameKey },
      select: { id: true },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      // Course perdue : quelqu'un vient de créer le même. On relit.
      const won = await db.player.findUnique({
        where: { nameKey },
        select: { id: true },
      });
      if (won) return won;
    }
    throw err;
  }
}

/** Renomme un ami. La clé de comparaison suit le nouveau prénom. */
export async function renamePlayer(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (trimmed === "") throw new Error("Un prénom est nécessaire.");
  await db.player.update({
    where: { id },
    data: { name: trimmed, nameKey: normalizePlayerName(trimmed) },
  });
}

/**
 * Retire quelqu'un du carnet.
 *
 * Ses scores partent avec lui (Cascade) mais pas sa présence aux soirées
 * passées : Participant.playerId passe à null (SetNull). La soirée a bien
 * eu lieu, avec lui — l'effacer serait réécrire l'histoire.
 */
export async function deletePlayer(id: string): Promise<void> {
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
    orderBy: { playedAt: "desc" },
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
  gameId: string;
  playedAt: Date;
  context: PlayContext;
  nightId?: string | null;
  direction: ScoreDirection;
  lines: ScoreLine[];
  coopWon?: boolean;
}): Promise<{ id: string }> {
  const winners = new Set(
    deriveWinners(input.lines, input.direction, input.coopWon ?? false),
  );

  return db.$transaction(async (tx) => {
    const play = await tx.play.create({
      data: {
        gameId: input.gameId,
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
  });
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
