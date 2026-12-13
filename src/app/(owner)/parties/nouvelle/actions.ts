// Server Actions de la saisie « c'est déjà fini ».

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { getGameById, setGameScoreDirection } from "@/server/games";
import { createPlayWithScores, findOrCreatePlayer } from "@/server/players";
import {
  finishedPlaySchema,
  normalizeScoreLine,
} from "@/lib/validation/play";
import { normalizePlayerName } from "@/lib/player-name";
import { logger } from "@/lib/logger";

type Result =
  | { ok: true; playId: string }
  | { ok: false; error: string };

/**
 * Enregistre une partie terminée avec ses scores.
 *
 * Les joueurs sont donnés par prénom, pas par identifiant : le formulaire
 * propose ceux de la dernière fois mais laisse taper n'importe qui, et
 * demander à l'utilisateur de gérer un carnet AVANT de pouvoir noter une
 * partie serait exactement la friction qu'on cherche à supprimer. Le
 * rattachement au carnet se fait ici, silencieusement.
 */
export async function logFinishedPlayAction(
  gameId: string,
  input: unknown,
): Promise<Result> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = finishedPlaySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Valeurs invalides",
    };
  }

  const outsideTitle = parsed.data.outsideTitle;
  if (outsideTitle && gameId) return { ok: false, error: "Choisis un seul jeu." };
  const game = outsideTitle ? null : await getGameById(gameId);
  if (!outsideTitle && !game) return { ok: false, error: "Jeu introuvable." };

  const lines = parsed.data.lines.map(normalizeScoreLine);

  // Deux fois le même prénom dans la même partie : le carnet les
  // fusionnerait en un seul joueur, et la contrainte (playId, playerId)
  // ferait échouer l'insertion avec un message illisible. On le dit avant.
  const keys = lines.map((l) => normalizePlayerName(l.name));
  const doublon = keys.find((k, i) => keys.indexOf(k) !== i);
  if (doublon) {
    return {
      ok: false,
      error: "Deux joueurs portent le même prénom dans cette partie.",
    };
  }

  try {
    // Le sens de victoire arrive avec la partie mais s'enregistre sur le
    // JEU : on ne le redemandera plus la prochaine fois.
    if (game && parsed.data.scoreDirection !== game.scoreDirection) {
      await setGameScoreDirection(gameId, parsed.data.scoreDirection);
    }

    // Rattachement au carnet, en séquence : findOrCreatePlayer gère déjà
    // la course sur la contrainte d'unicité, mais deux prénoms distincts
    // n'entrent pas en conflit — c'est donc l'ordre le plus simple à lire.
    const resolved: { playerId: string; score: number | null }[] = [];
    for (const line of lines) {
      const player = await findOrCreatePlayer(line.name);
      resolved.push({ playerId: player.id, score: line.score });
    }

    const play = await createPlayWithScores({
      gameId,
      outsideTitle,
      memory: parsed.data.memory,
      durationSeconds: parsed.data.durationSeconds,
      roundCount: parsed.data.roundCount,
      playedAt: new Date(parsed.data.playedAt),
      context: parsed.data.context,
      direction: parsed.data.scoreDirection,
      lines: resolved,
      coopWon: parsed.data.coopWon,
    });

    revalidatePath("/");
    revalidatePath("/parties/nouvelle");
    if (gameId) revalidatePath(`/library/${gameId}`);
    revalidatePath("/history");
    revalidatePath("/bilan");
    revalidatePath("/defis");

    return { ok: true, playId: play.id };
  } catch (err) {
    logger.error("logFinishedPlayAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}
