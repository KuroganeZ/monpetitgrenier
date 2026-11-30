// Noms lus pour les titres d'onglet des pages propriétaire (nom du jeu, de
// la soirée, de l'ami).
//
// La session n'est vérifiée que par le layout (owner) : les métadonnées,
// elles, se calculent à part. Chaque lecture vérifie donc d'abord la
// session, pour qu'un nom n'apparaisse jamais dans une page servie à un
// visiteur non connecté. Sans session ou sans résultat : null, et la page
// garde un titre générique.

import "server-only";
import { auth } from "@/auth";
import { db } from "@/lib/db";

async function signedIn(): Promise<boolean> {
  return Boolean((await auth())?.user);
}

export async function ownerGameName(id: string): Promise<string | null> {
  if (!(await signedIn())) return null;
  const game = await db.game.findUnique({ where: { id }, select: { name: true } });
  return game?.name ?? null;
}

export async function ownerNightTitle(id: string): Promise<string | null> {
  if (!(await signedIn())) return null;
  const night = await db.night.findUnique({ where: { id }, select: { title: true } });
  return night?.title ?? null;
}

export async function ownerPlayerName(id: string): Promise<string | null> {
  if (!(await signedIn())) return null;
  const player = await db.player.findUnique({ where: { id }, select: { name: true } });
  return player?.name ?? null;
}
