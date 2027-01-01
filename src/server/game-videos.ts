// Vidéos des règles d'un jeu (liens YouTube). Seul module à toucher à la
// table GameVideo (cf. CLAUDE.md, couches).

import "server-only";
import { db } from "@/lib/db";
import {rawRulesQuarantined} from "./griotte-raw-quarantine";
import { MAX_VIDEOS_PER_GAME } from "@/lib/validation/game-video";

export async function listGameVideos(gameId: string) {
  if(await rawRulesQuarantined(gameId))return [];
  return db.gameVideo.findMany({
    where: { gameId },
    orderBy: { createdAt: "asc" },
    select: { id: true, url: true, title: true },
  });
}

export type GameVideoSummary = Awaited<ReturnType<typeof listGameVideos>>[number];

export async function addGameVideo(input: {
  gameId: string;
  url: string;
  title: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if(await rawRulesQuarantined(input.gameId))return {ok:false,error:"Règles temporairement protégées."};
  const game = await db.game.findUnique({
    where: { id: input.gameId },
    select: { _count: { select: { videos: true } } },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };
  if (game._count.videos >= MAX_VIDEOS_PER_GAME) {
    return { ok: false, error: `${MAX_VIDEOS_PER_GAME} vidéos au plus par jeu.` };
  }
  await db.gameVideo.create({ data: input });
  return { ok: true };
}

/** Retire une vidéo. Renvoie l'id de son jeu, ou null si elle n'existe plus. */
export async function removeGameVideo(id: string): Promise<string | null> {
  const video = await db.gameVideo.findUnique({ where: { id }, select: { gameId: true } });
  if (!video||await rawRulesQuarantined(video.gameId)) return null;
  await db.gameVideo.delete({ where: { id } });
  return video.gameId;
}
