// Server Actions au niveau d'une soirée (propose / retire un jeu).

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import {
  saveNightChoice,
  addGameToNight,
  addGamesToNight,
  cloneNight,
  deleteNight,
  removeGameFromNight,
  setNightGamePlayed,
  setNightGameScore,
  setNightRecap,
} from "@/server/nights";
import {
  nightChoiceSchema,
  fixNightDateSchema,
  nightGameScoreSchema,
  normalizeNightGameScoreForDb,
} from "@/lib/validation/night";
import { joinNightSchema } from "@/lib/validation/participant";
import { gameIdsSchema } from "@/lib/validation/bulk";
import { renameParticipant } from "@/server/participants";
import { fixNightDate } from "@/server/date-poll";
import { logger } from "@/lib/logger";
import { nightRecapSchema, type NightRecapInput } from "@/lib/validation/night-recap";
import { closeNightRecap } from "@/server/nights";
import { relinkParticipantAfterRename, syncNightGamePlayers } from "@/server/night-people";

type ActionResult = { ok: true } | { ok: false; error: string };

/** Vérifie que la session est propriétaire de la soirée. */
async function requireOwnership(
  nightId: string,
): Promise<
  | { ok: false; error: string }
  | { ok: true; nightId: string }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié." };
  }
  const night = await db.night.findUnique({
    where: { id: nightId },
    select: { ownerId: true },
  });
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }
  if (night.ownerId !== session.user.id) {
    return { ok: false, error: "Tu n'es pas propriétaire de cette soirée." };
  }
  return { ok: true, nightId };
}

/**
 * Renomme un invité (correction de graphie / désambiguïsation d'homonymes).
 * Le leaderboard groupe par nom normalisé : ce renommage est l'outil de
 * fusion/scission contrôlée des historiques.
 */
export async function renameParticipantAction(
  nightId: string,
  participantId: string,
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  const parsed = joinNightSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Prénom invalide",
    };
  }
  if (typeof participantId !== "string" || participantId.length === 0) {
    return { ok: false, error: "Invité invalide." };
  }

  try {
    const res = await renameParticipant(
      participantId,
      nightId,
      parsed.data.name,
    );
    if (!res.ok) return { ok: false, error: res.reason };
    // Le nouveau prénom mène à sa fiche du carnet ; ses parties suivent.
    await relinkParticipantAfterRename(participantId);
    revalidatePath(`/nights/${nightId}`);
    revalidatePath(`/leaderboard`);
    revalidatePath(`/amis`);
    return { ok: true };
  } catch (err) {
    logger.error("renameParticipantAction", { err });
    return { ok: false, error: "Erreur lors du renommage." };
  }
}

/**
 * Clone une soirée existante avec une nouvelle date. Crée une Night
 * neuve (nouveau shareCode), copie titre/lieu/description et les jeux
 * proposés. Les participants, votes, wasPlayed et recap NE SONT PAS
 * clonés (ils restent attachés à la soirée d'origine).
 *
 * Retourne l'id de la nouvelle soirée pour que le client puisse y
 * naviguer.
 */
export async function fixNightDateAction(
  nightId: string,
  optionId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  const parsed = fixNightDateSchema.safeParse({ optionId });
  if (!parsed.success) return { ok: false, error: "Date invalide." };

  try {
    const fixed = await fixNightDate(nightId, parsed.data.optionId);
    if (!fixed) return { ok: false, error: "Cette date n'est plus proposée." };
    revalidatePath("/");
    revalidatePath("/nights");
    revalidatePath(`/nights/${nightId}`);
    return { ok: true };
  } catch (err) {
    logger.error("fixNightDateAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}

export async function cloneNightAction(
  sourceNightId: string,
  newDateIso: string,
): Promise<{ ok: true; newId: string } | { ok: false; error: string }> {
  const ctx = await requireOwnership(sourceNightId);
  if (!ctx.ok) return ctx;

  // L'ownership est revalidé via requireOwnership ci-dessus. On lit
  // l'ownerId courant depuis la session.
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié." };
  }

  const newDate = new Date(newDateIso);
  if (Number.isNaN(newDate.getTime())) {
    return { ok: false, error: "Date invalide." };
  }

  try {
    const { id } = await cloneNight(sourceNightId, newDate, session.user.id);
    revalidatePath("/nights");
    return { ok: true, newId: id };
  } catch (err) {
    logger.error("cloneNightAction", { err });
    return { ok: false, error: "Erreur lors du clonage." };
  }
}

export async function proposeGameAction(
  nightId: string,
  gameId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await addGameToNight(nightId, gameId);
    revalidatePath(`/nights/${nightId}`);
    revalidatePath("/nights");
    return { ok: true };
  } catch (err) {
    logger.error("proposeGameAction", { err });
    return { ok: false, error: "Erreur lors de la proposition." };
  }
}

/**
 * Propose plusieurs jeux d'un coup, depuis la sélection multiple de la
 * ludothèque. Les jeux prêtés ou déjà proposés sont ignorés
 * (cf. addGamesToNight) et comptés dans `skipped`.
 */
export async function proposeGamesAction(
  nightId: string,
  gameIds: string[],
): Promise<
  { ok: true; updated: number; skipped: number } | { ok: false; error: string }
> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  const parsed = gameIdsSchema.safeParse(gameIds);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Sélection invalide." };
  }

  try {
    const result = await addGamesToNight(nightId, parsed.data);
    revalidatePath(`/nights/${nightId}`);
    revalidatePath("/nights");
    revalidatePath("/");
    return { ok: true, ...result };
  } catch (err) {
    logger.error("proposeGamesAction", { err });
    return { ok: false, error: "Erreur lors de la proposition." };
  }
}

export async function unproposeGameAction(
  nightId: string,
  nightGameId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await removeGameFromNight(nightGameId);
    revalidatePath(`/nights/${nightId}`);
    revalidatePath("/nights");
    return { ok: true };
  } catch (err) {
    logger.error("unproposeGameAction", { err });
    return { ok: false, error: "Erreur lors du retrait." };
  }
}

export async function setNightGamePlayedAction(
  nightId: string,
  nightGameId: string,
  played: boolean,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await setNightGamePlayed(nightGameId, played);
    revalidatePath(`/nights/${nightId}`);
    return { ok: true };
  } catch (err) {
    logger.error("setNightGamePlayedAction", { err });
    return { ok: false, error: "Erreur lors de la mise à jour." };
  }
}

/**
 * Enregistre ou met à jour le score d'une partie (gagnant, points, note,
 * commentaire). Tous les champs sont optionnels — l'owner saisit ce qu'il
 * veut.
 *
 * Validation côté serveur :
 *   - Le winnerParticipantId, s'il est fourni, doit appartenir à la soirée
 *     courante (sinon on rejette, defense in depth contre les payloads
 *     forgés depuis devtools).
 *   - Le score doit être un entier positif ou vide.
 *   - La note doit être 1-5 ou vide.
 */
export async function setNightGameScoreAction(
  nightId: string,
  nightGameId: string,
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  const parsed = nightGameScoreSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Valeurs invalides.",
    };
  }

  // Defense in depth : vérifie que le NightGame et TOUS les participantId
  // référencés (winner + scores) appartiennent bien à cette soirée. Évite
  // qu'un payload forgé puisse écrire des scores sur la soirée d'autrui.
  const referencedParticipantIds = new Set<string>();
  if (parsed.data.winnerParticipantId) {
    referencedParticipantIds.add(parsed.data.winnerParticipantId);
  }
  for (const pid of Object.keys(parsed.data.playerScores ?? {})) {
    if ((parsed.data.playerScores ?? {})[pid] !== "") {
      referencedParticipantIds.add(pid);
    }
  }

  const [ng, participantsInNight] = await Promise.all([
    db.nightGame.findUnique({
      where: { id: nightGameId },
      select: { nightId: true },
    }),
    referencedParticipantIds.size > 0
      ? db.participant.findMany({
          where: {
            id: { in: [...referencedParticipantIds] },
            nightId,
          },
          select: { id: true },
        })
      : Promise.resolve([]),
  ]);

  if (!ng || ng.nightId !== nightId) {
    return { ok: false, error: "Ce jeu n'appartient pas à cette soirée." };
  }
  if (participantsInNight.length !== referencedParticipantIds.size) {
    return {
      ok: false,
      error: "Un joueur référencé n'est pas participant de cette soirée.",
    };
  }

  try {
    await setNightGameScore(
      nightGameId,
      normalizeNightGameScoreForDb(parsed.data),
    );
    // Le gagnant et les scores suivent dans le journal des parties.
    await syncNightGamePlayers(nightGameId);
    revalidatePath(`/nights/${nightId}`);
    return { ok: true };
  } catch (err) {
    logger.error("setNightGameScoreAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function setNightRecapAction(
  nightId: string,
  recap: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  const trimmed = typeof recap === "string" ? recap.trim() : "";
  if (trimmed.length > 5000) {
    return { ok: false, error: "Notes trop longues (5000 caractères max)." };
  }

  try {
    await setNightRecap(nightId, trimmed === "" ? null : trimmed);
    revalidatePath(`/nights/${nightId}`);
    return { ok: true };
  } catch (err) {
    logger.error("setNightRecapAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function deleteNightAction(
  nightId: string,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  try {
    await deleteNight(nightId);
    revalidatePath("/nights");
    return { ok: true };
  } catch (err) {
    logger.error("deleteNightAction", { err });
    return { ok: false, error: "Erreur lors de la suppression." };
  }
}

/**
 * Enregistre le bilan d'une soirée en une fois (écran « Bilan de la
 * soirée ») : jeux joués, gagnants, jeux joués non proposés.
 */
export async function closeNightRecapAction(
  nightId: string,
  input: NightRecapInput,
): Promise<ActionResult> {
  const ctx = await requireOwnership(nightId);
  if (!ctx.ok) return ctx;

  const parsed = nightRecapSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Bilan invalide." };

  try {
    const result = await closeNightRecap(nightId, parsed.data);
    if (!result.ok) return result;
    // Le bilan nourrit le journal : accueil, historique, classements.
    for (const path of [`/nights/${nightId}`, "/nights", "/", "/history", "/leaderboard"]) {
      revalidatePath(path);
    }
    return { ok: true };
  } catch (err) {
    logger.error("closeNightRecapAction", { err });
    return { ok: false, error: "Le bilan n'a pas pu être enregistré." };
  }
}

export async function chooseProposalAction(input: {
  nightId: string;
  expected: string | null;
  proposalId: string | null;
}): Promise<ActionResult> {
  const parsed = nightChoiceSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Sélection invalide." };
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Connexion requise." };
  const { nightId, expected, proposalId } = parsed.data;
  const saved = await saveNightChoice(session.user.id, nightId, expected, proposalId);
  revalidatePath(`/nights/${nightId}`);
  revalidatePath("/");
  if (!saved) {
    return { ok: false, error: "La soirée a changé. Vérifie le choix avant de réessayer." };
  }
  revalidatePath("/nights");
  return { ok: true };
}
