// Accès serveur aux participants (côté invité d'une soirée).

import "server-only";
import { cache } from "react";
import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import { getParticipantCookieValue } from "@/lib/participant-cookie";

/**
 * Retourne le Participant courant pour cette soirée (selon le cookie), ou null.
 *
 * Enveloppé dans React `cache()` pour dédupliquer les appels au sein d'une
 * même requête : la fonction est appelée à la fois par le layout invité
 * (pour afficher le nom dans le header) et par la page (pour la logique
 * RSVP/vote). Sans cache, ça fait 2 fois la même requête Prisma.
 */
export const getCurrentParticipant = cache(async function getCurrentParticipant(
  shareCode: string,
) {
  const cookieValue = await getParticipantCookieValue(shareCode);
  if (!cookieValue) return null;

  const night = await db.night.findUnique({
    where: { shareCode },
    select: { id: true },
  });
  if (!night) return null;

  return db.participant.findUnique({
    where: {
      nightId_cookieId: { nightId: night.id, cookieId: cookieValue },
    },
  });
});

/**
 * Crée un Participant pour une soirée donnée.
 *  - Si le prénom existe déjà dans cette soirée, on suffixe : "Alex" → "Alex (2)"
 *  - cookieId = random hex 32 chars (collision astronomiquement improbable)
 */
export async function createParticipant(
  nightId: string,
  rawName: string,
): Promise<{ id: string; cookieId: string }> {
  let finalName = rawName;
  let suffix = 2;
  while (
    await db.participant.findFirst({
      where: { nightId, name: finalName },
      select: { id: true },
    })
  ) {
    finalName = `${rawName} (${suffix++})`;
  }

  const cookieId = randomBytes(16).toString("hex");

  const created = await db.participant.create({
    // lastSeenAt = now() à la création : un participant qui vient de
    // rejoindre est par définition actif maintenant.
    data: { nightId, name: finalName, cookieId, lastSeenAt: new Date() },
    select: { id: true, cookieId: true },
  });

  return created;
}

/**
 * Renomme un participant (outil owner). Sert à corriger une graphie ou à
 * désambiguïser des homonymes : le leaderboard groupe par nom normalisé,
 * donc « Marc » et « Marc D. » sont deux personnes distinctes, tandis
 * qu'unifier la graphie fusionne les historiques.
 *
 * Refuse si le nom est déjà pris dans la même soirée (deux invités
 * visuellement identiques = source de confusion, contrairement au join où
 * on suffixe automatiquement).
 */
export async function renameParticipant(
  participantId: string,
  nightId: string,
  rawName: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const clash = await db.participant.findFirst({
    where: { nightId, name: rawName, id: { not: participantId } },
    select: { id: true },
  });
  if (clash) {
    return { ok: false, reason: "Un autre invité porte déjà ce prénom." };
  }

  // updateMany + filtre nightId : défense en profondeur — le participant
  // doit appartenir à la soirée dont l'ownership a été vérifié.
  const res = await db.participant.updateMany({
    where: { id: participantId, nightId },
    data: { name: rawName },
  });
  if (res.count === 0) {
    return { ok: false, reason: "Invité introuvable dans cette soirée." };
  }
  return { ok: true };
}

export async function setParticipantRsvp(
  participantId: string,
  rsvp: "YES" | "NO" | "MAYBE",
): Promise<void> {
  // Si le participant passe à "NO", ses votes n'ont plus de sens
  // (il ne vient pas, donc ses préférences ne doivent pas peser dans la
  // recommandation). On nettoie atomiquement avec l'update du rsvp.
  if (rsvp === "NO") {
    await db.$transaction([
      db.vote.deleteMany({ where: { participantId } }),
      db.participant.update({
        where: { id: participantId },
        data: { rsvp, lastSeenAt: new Date() },
      }),
    ]);
    return;
  }

  await db.participant.update({
    where: { id: participantId },
    data: { rsvp, lastSeenAt: new Date() },
  });
}

export async function setParticipantAlternativeDate(
  participantId: string,
  date: Date | null,
): Promise<void> {
  await db.participant.update({
    where: { id: participantId },
    data: { alternativeDate: date, lastSeenAt: new Date() },
  });
}

/**
 * Met à jour les contributions optionnelles d'un invité (nourriture + boisson).
 * Chaque champ "" est converti en null à l'insertion. Le champ
 * proposedGameName a été retiré de l'UI : il est désormais remplacé par
 * un vrai NightGame proposé via GuestProposeGameDialog. Le champ DB
 * existe encore mais n'est plus touché ici.
 */
export async function setParticipantContributions(
  participantId: string,
  input: {
    foodContribution: string;
    drinkContribution: string;
  },
): Promise<void> {
  await db.participant.update({
    where: { id: participantId },
    data: {
      foodContribution: input.foodContribution || null,
      drinkContribution: input.drinkContribution || null,
      lastSeenAt: new Date(),
    },
  });
}
