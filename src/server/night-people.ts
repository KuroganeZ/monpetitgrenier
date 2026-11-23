// Invités de soirée et carnet d'amis : un seul carnet.
//
// Chaque invité (Participant) est rattaché à la fiche du carnet (Player)
// qui porte son prénom, et chaque jeu joué en soirée écrit ses joueurs
// dans le journal (PlayScore), comme une partie notée à la maison. « Mes
// amis », la fiche d'un ami et les classements comptent ainsi les mêmes
// parties et les mêmes victoires.
//
// SEUL module qui fait le lien ; à appeler depuis une Server Action qui a
// déjà vérifié les droits.

import "server-only";
import { Rsvp } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { carnetName, playScoreRows } from "@/lib/night-people";
import { findOrCreatePlayer } from "@/server/players";

/**
 * Rattache un invité au carnet par son prénom, s'il ne l'a jamais été.
 * Renvoie l'id de l'ami, ou null si l'invité a été détaché depuis (un ami
 * retiré du carnet n'est pas recréé).
 */
export async function linkParticipantToCarnet(participantId: string): Promise<string | null> {
  const p = await db.participant.findUnique({
    where: { id: participantId },
    select: { name: true, playerId: true, carnetLinkedAt: true },
  });
  if (!p) return null;
  if (p.playerId) return p.playerId;
  if (p.carnetLinkedAt) return null;
  const name = carnetName(p.name);
  if (name === "") return null;
  const player = await findOrCreatePlayer(name);
  await db.participant.update({
    where: { id: participantId },
    data: { playerId: player.id, carnetLinkedAt: new Date() },
  });
  return player.id;
}

/** Les invités présents d'une soirée : ceux qui ont dit oui. */
async function yesParticipantIds(nightId: string): Promise<string[]> {
  const rows = await db.participant.findMany({
    where: { nightId, rsvp: Rsvp.YES },
    orderBy: { joinedAt: "asc" },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

/**
 * Écrit dans le journal les joueurs d'un jeu joué en soirée : une ligne
 * PlayScore par ami, avec sa victoire et son score de soirée.
 *
 * `participantIds` : qui a joué. Absent, on garde les joueurs déjà
 * inscrits au journal, ou à défaut les invités qui ont dit oui.
 * Sans partie au journal (jeu pas marqué joué), ne fait rien.
 */
export async function syncNightGamePlayers(
  nightGameId: string,
  participantIds?: string[],
): Promise<void> {
  const ng = await db.nightGame.findUnique({
    where: { id: nightGameId },
    select: {
      nightId: true,
      gameId: true,
      winnerParticipantId: true,
      playerScores: { select: { participantId: true, score: true } },
    },
  });
  if (!ng) return;
  const play = await db.play.findFirst({
    where: { nightId: ng.nightId, gameId: ng.gameId },
    select: { id: true, scores: { select: { playerId: true } } },
  });
  if (!play) return;

  let ids = participantIds;
  if (!ids) {
    const known = new Set(play.scores.map((s) => s.playerId));
    ids =
      known.size > 0
        ? (
            await db.participant.findMany({
              where: { nightId: ng.nightId, playerId: { in: [...known] } },
              select: { id: true },
            })
          ).map((p) => p.id)
        : await yesParticipantIds(ng.nightId);
  }
  // Le gagnant joue forcément.
  if (ng.winnerParticipantId && !ids.includes(ng.winnerParticipantId)) {
    ids = [...ids, ng.winnerParticipantId];
  }

  const players: { participantId: string; playerId: string }[] = [];
  for (const participantId of ids) {
    const playerId = await linkParticipantToCarnet(participantId);
    if (playerId) players.push({ participantId, playerId });
  }
  const rows = playScoreRows({
    players,
    winnerParticipantId: ng.winnerParticipantId,
    scores: ng.playerScores,
  });

  await db.$transaction([
    db.playScore.deleteMany({ where: { playId: play.id } }),
    db.playScore.createMany({ data: rows.map((r) => ({ playId: play.id, ...r })) }),
  ]);
}

/**
 * Reprise de l'historique, au démarrage du serveur (instrumentation.ts) :
 * rattache au carnet les invités jamais rattachés, puis écrit au journal
 * les joueurs des jeux joués en soirée qui n'en ont pas, sur les soirées
 * dont le bilan n'a pas été fait. Ne refait rien deux fois.
 */
export async function backfillNightPeople(): Promise<void> {
  const participants = await db.participant.findMany({
    where: { carnetLinkedAt: null, playerId: null },
    select: { id: true },
  });
  for (const p of participants) await linkParticipantToCarnet(p.id);

  const games = await db.nightGame.findMany({
    where: { wasPlayed: true, night: { recapClosedAt: null } },
    select: { id: true, nightId: true, gameId: true },
  });
  let filled = 0;
  for (const g of games) {
    const play = await db.play.findFirst({
      where: { nightId: g.nightId, gameId: g.gameId },
      select: { _count: { select: { scores: true } } },
    });
    if (!play || play._count.scores > 0) continue;
    await syncNightGamePlayers(g.id);
    filled++;
  }
  if (participants.length > 0 || filled > 0) {
    logger.info("backfillNightPeople", { linked: participants.length, playsFilled: filled });
  }
}

/**
 * Après un renommage par le propriétaire (« Nico » devient « Nicolas ») :
 * l'invité rejoint la fiche du carnet de son nouveau prénom, et les jeux
 * joués de sa soirée suivent, avec les mêmes joueurs qu'avant.
 */
export async function relinkParticipantAfterRename(participantId: string): Promise<void> {
  const p = await db.participant.findUnique({
    where: { id: participantId },
    select: { nightId: true, name: true, playerId: true },
  });
  if (!p) return;

  // Qui jouait à quoi, avant que la fiche ne change.
  const games = await db.nightGame.findMany({
    where: { nightId: p.nightId, wasPlayed: true },
    select: { id: true, gameId: true },
  });
  const before = new Map<string, string[]>();
  for (const g of games) {
    const play = await db.play.findFirst({
      where: { nightId: p.nightId, gameId: g.gameId },
      select: { scores: { select: { playerId: true } } },
    });
    const playerIds = new Set(play?.scores.map((s) => s.playerId) ?? []);
    const ids = (
      await db.participant.findMany({
        where: { nightId: p.nightId, playerId: { in: [...playerIds] } },
        select: { id: true },
      })
    ).map((x) => x.id);
    before.set(g.id, ids);
  }

  const name = carnetName(p.name);
  if (name === "") return;
  const player = await findOrCreatePlayer(name);
  await db.participant.update({
    where: { id: participantId },
    data: { playerId: player.id, carnetLinkedAt: new Date() },
  });
  for (const [nightGameId, ids] of before) {
    if (ids.length > 0) await syncNightGamePlayers(nightGameId, ids);
  }
}

/**
 * Pour l'écran de bilan : les invités déjà inscrits au journal comme
 * joueurs de chaque jeu joué de la soirée (id du jeu de soirée → invités).
 * Un jeu sans joueurs au journal n'y figure pas.
 */
export async function listNightGamePlayers(nightId: string): Promise<Map<string, string[]>> {
  const [games, participants, plays] = await Promise.all([
    db.nightGame.findMany({ where: { nightId, wasPlayed: true }, select: { id: true, gameId: true } }),
    db.participant.findMany({ where: { nightId, playerId: { not: null } }, select: { id: true, playerId: true } }),
    db.play.findMany({
      where: { nightId },
      select: { gameId: true, scores: { select: { playerId: true } } },
    }),
  ]);
  const result = new Map<string, string[]>();
  for (const g of games) {
    const play = plays.find((p) => p.gameId === g.gameId);
    const playerIds = new Set(play?.scores.map((s) => s.playerId) ?? []);
    if (playerIds.size === 0) continue;
    result.set(
      g.id,
      participants.filter((p) => p.playerId && playerIds.has(p.playerId)).map((p) => p.id),
    );
  }
  return result;
}
