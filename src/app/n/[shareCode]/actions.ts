// Server Actions côté invité (page publique /n/[shareCode]).

"use server";

import { revalidatePath } from "next/cache";
import type { Participant } from "@prisma/client";
import {
  joinNightSchema,
  setAlternativeDateSchema,
  setContributionsSchema,
  setDateAnswerSchema,
  setRsvpSchema,
} from "@/lib/validation/participant";
import { setParticipantCookieValue } from "@/lib/participant-cookie";
import {
  addGameToNightByGuest,
  getNightByShareCode,
  removeGuestProposedGame,
} from "@/server/nights";
import {
  createParticipant,
  getCurrentParticipant,
  setParticipantAlternativeDate,
  setParticipantContributions,
  setParticipantRsvp,
} from "@/server/participants";
import { toggleVote } from "@/server/votes";
import { toggleKnown } from "@/server/known-games";
import { answerDateOption } from "@/server/date-poll";
import { linkParticipantToCarnet } from "@/server/night-people";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import { isNightOver } from "@/lib/night-window";

type ActionResult =
  | { ok: true }
  | { ok: false; error: string };

type GuestContext =
  | { ok: false; error: string }
  | {
      ok: true;
      nightId: string;
      participant: Participant;
    };

async function requireGuestContext(shareCode: string): Promise<GuestContext> {
  const night = await getNightByShareCode(shareCode);
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }
  // Fenêtre de soirée, pas heure de début : un invité qui arrive à 21h30
  // pour une soirée de 20h doit encore pouvoir voter et répondre.
  if (isNightOver(night.date, new Date())) {
    return { ok: false, error: "Cette soirée est terminée." };
  }
  const me = await getCurrentParticipant(shareCode);
  if (!me) {
    return { ok: false, error: "Tu n'es pas inscrit·e à cette soirée." };
  }

  // Limite anti-spam par participant (cookie déjà existant, pas de nouvelle
  // donnée perso). Couvre toutes les mutations invité qui passent par ici
  // (RSVP, vote, contributions, propositions de jeu).
  const rl = checkRateLimit(`guest:${me.id}`, { limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return { ok: false, error: "Tu vas trop vite, patiente un instant." };
  }

  return { ok: true, nightId: night.id, participant: me };
}

export async function joinNightAction(
  shareCode: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = joinNightSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Prénom invalide",
    };
  }

  // Pas encore de participant ici → on limite par shareCode pour éviter le
  // spam d'inscriptions sur une soirée.
  const rl = checkRateLimit(`join:${shareCode}`, { limit: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return { ok: false, error: "Trop de tentatives. Patiente un instant." };
  }

  const night = await getNightByShareCode(shareCode);
  if (!night) {
    return { ok: false, error: "Soirée introuvable." };
  }

  // Idem : le retardataire doit pouvoir rejoindre pendant la soirée.
  if (isNightOver(night.date, new Date())) {
    return { ok: false, error: "Cette soirée est terminée." };
  }

  try {
    const { id, cookieId } = await createParticipant(night.id, parsed.data.name);
    // L'invité rejoint la fiche de son prénom dans le carnet d'amis.
    await linkParticipantToCarnet(id).catch((err) =>
      logger.error("linkParticipantToCarnet", { err }),
    );
    await setParticipantCookieValue(shareCode, cookieId);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    logger.error("joinNightAction", { err });
    return { ok: false, error: "Erreur lors de la connexion. Réessaie." };
  }
}

/** Sondage de date : Oui / Si besoin / Non pour une des dates proposées. */
export async function setDateAnswerAction(
  shareCode: string,
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const parsed = setDateAnswerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Valeur invalide." };

  try {
    const saved = await answerDateOption({
      nightId: ctx.nightId,
      participantId: ctx.participant.id,
      ...parsed.data,
    });
    if (!saved) {
      return { ok: false, error: "Cette date n'est plus proposée." };
    }
    revalidatePath(`/n/${shareCode}`);
    revalidatePath(`/nights/${ctx.nightId}`);
    return { ok: true };
  } catch (err) {
    logger.error("setDateAnswerAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function setRsvpAction(
  shareCode: string,
  rsvp: "YES" | "NO" | "MAYBE",
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const parsed = setRsvpSchema.safeParse({ rsvp });
  if (!parsed.success) return { ok: false, error: "Valeur invalide." };

  try {
    await setParticipantRsvp(ctx.participant.id, parsed.data.rsvp);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    logger.error("setRsvpAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function setAlternativeDateAction(
  shareCode: string,
  isoDate: string | null,
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const parsed = setAlternativeDateSchema.safeParse({ isoDate });
  if (!parsed.success) return { ok: false, error: "Date invalide." };

  let date: Date | null = null;
  if (parsed.data.isoDate) {
    date = new Date(parsed.data.isoDate);
    if (Number.isNaN(date.getTime())) {
      return { ok: false, error: "Date invalide." };
    }
  }

  try {
    await setParticipantAlternativeDate(ctx.participant.id, date);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    logger.error("setAlternativeDateAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function setContributionsAction(
  shareCode: string,
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const parsed = setContributionsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Valeurs invalides.",
    };
  }

  try {
    await setParticipantContributions(ctx.participant.id, parsed.data);
    revalidatePath(`/n/${shareCode}`);
    return { ok: true };
  } catch (err) {
    logger.error("setContributionsAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

/**
 * Action invité : proposer un jeu de la bibliothèque de l'owner. Le jeu
 * rejoint la liste "Jeux proposés" et devient votable par tous les autres
 * invités. Un invité ne peut proposer qu'UN seul jeu par soirée (contrainte
 * applicative, pas DB). Pour en proposer un autre, il doit d'abord retirer
 * le précédent.
 */
export async function guestProposeGameAction(
  shareCode: string,
  gameId: string,
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  if (typeof gameId !== "string" || gameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await addGameToNightByGuest(ctx.nightId, gameId, ctx.participant.id);
    revalidatePath(`/n/${shareCode}`);
    // Revalide aussi la page owner pour que l'organisateur voie le jeu
    // proposé apparaître immédiatement quand il actualise sa fiche.
    revalidatePath(`/nights/${ctx.nightId}`);
    return { ok: true };
  } catch (err) {
    // Les erreurs sémantiques (déjà proposé, déjà dans la soirée) sont
    // remontées telles quelles via err.message ; les autres restent
    // génériques pour ne pas leaker.
    if (err instanceof Error) {
      // On garde uniquement les messages "courts et FR" qu'on contrôle
      // dans addGameToNightByGuest. Les messages Prisma bruts (anglais
      // + stack) ne doivent pas remonter au user.
      const knownPrefixes = [
        "Tu as déjà proposé",
        "Ce jeu est déjà",
      ];
      if (knownPrefixes.some((p) => err.message.startsWith(p))) {
        return { ok: false, error: err.message };
      }
    }
    logger.error("guestProposeGameAction", { err });
    return { ok: false, error: "Erreur lors de la proposition." };
  }
}

/** Action invité : retirer le jeu qu'on a soi-même proposé. */
export async function guestUnproposeGameAction(
  shareCode: string,
  nightGameId: string,
): Promise<ActionResult> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    await removeGuestProposedGame(nightGameId, ctx.participant.id);
    revalidatePath(`/n/${shareCode}`);
    revalidatePath(`/nights/${ctx.nightId}`);
    return { ok: true };
  } catch (err) {
    if (err instanceof Error) {
      const knownPrefixes = [
        "Jeu introuvable",
        "Tu ne peux retirer",
        "Impossible de retirer",
      ];
      if (knownPrefixes.some((p) => err.message.startsWith(p))) {
        return { ok: false, error: err.message };
      }
    }
    logger.error("guestUnproposeGameAction", { err });
    return { ok: false, error: "Erreur lors du retrait." };
  }
}

export async function toggleVoteAction(
  shareCode: string,
  nightGameId: string,
): Promise<{ ok: true; voted: boolean } | { ok: false; error: string }> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  const { participant, nightId } = ctx;
  if (participant.rsvp !== "YES" && participant.rsvp !== "MAYBE") {
    return {
      ok: false,
      error: "Réponds d'abord oui ou peut-être avant de voter.",
    };
  }

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    const result = await toggleVote(participant.id, nightGameId, nightId);
    if (result === "wrong-night") {
      return { ok: false, error: "Ce jeu n'appartient pas à cette soirée." };
    }
    revalidatePath(`/n/${shareCode}`);
    return { ok: true, voted: result === "created" };
  } catch (err) {
    logger.error("toggleVoteAction", { err });
    return { ok: false, error: "Erreur lors du vote." };
  }
}

/**
 * « Je connais les règles » sur un jeu proposé : bascule. Ouvert à tout
 * invité inscrit, même sans réponse oui : savoir qui connaît aide l'hôte
 * à préparer, et ça ne pèse pas sur le choix des jeux.
 */
export async function toggleKnownAction(
  shareCode: string,
  nightGameId: string,
): Promise<{ ok: true; known: boolean } | { ok: false; error: string }> {
  const ctx = await requireGuestContext(shareCode);
  if (!ctx.ok) return ctx;

  if (typeof nightGameId !== "string" || nightGameId.length === 0) {
    return { ok: false, error: "Jeu invalide." };
  }

  try {
    const result = await toggleKnown(ctx.participant.id, nightGameId, ctx.nightId);
    if (result === "wrong-night") {
      return { ok: false, error: "Ce jeu n'appartient pas à cette soirée." };
    }
    revalidatePath(`/n/${shareCode}`);
    return { ok: true, known: result === "created" };
  } catch (err) {
    logger.error("toggleKnownAction", { err });
    return { ok: false, error: "Erreur, réessaie dans un instant." };
  }
}
