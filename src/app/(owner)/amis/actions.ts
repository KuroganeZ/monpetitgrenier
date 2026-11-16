// Server Actions du carnet d'amis : renommer, fusionner, retirer.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  PlayerHasLoanError,
  PlayerLookTakenError,
  PlayerMergeConflictError,
  PlayerNameTakenError,
  setPlayerLook,
  deletePlayer,
  getPlayerDetail,
  mergePlayers,
  renamePlayer,
} from "@/server/players";
import {
  mergePlayersSchema,
  playerLookSchema,
  playerNameSchema,
} from "@/lib/validation/player";
import { mergeBlocker } from "@/lib/player-stats";
import { isAvatarColor } from "@/lib/player-look";
import { logger } from "@/lib/logger";

export type PlayerActionResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      /** Présent quand le prénom est pris : l'écran propose de fusionner. */
      takenBy?: { id: string; name: string };
    };

/** Tout ce qui affiche un prénom d'ami doit se relire. */
function revalidatePlayerSurfaces(id?: string) {
  revalidatePath("/amis");
  if (id) revalidatePath(`/amis/${id}`);
  revalidatePath("/parties/nouvelle");
  revalidatePath("/leaderboard");
  revalidatePath("/history");
  // Les prêts affichent le prénom de l'emprunteur.
  revalidatePath("/listes");
}

/** Donne son jeton à un ami : un dé et une couleur que personne d'autre n'a. */
export async function setPlayerLookAction(
  id: string,
  input: unknown,
): Promise<PlayerActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = playerLookSchema.safeParse(input);
  if (!parsed.success || !isAvatarColor(parsed.data.color)) {
    return { ok: false, error: "Jeton invalide." };
  }

  try {
    await setPlayerLook(id, { die: parsed.data.die, color: parsed.data.color });
    // Le jeton s'affiche partout : tout le layout du propriétaire se relit.
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    if (err instanceof PlayerLookTakenError) {
      return { ok: false, error: `${err.message} Change le dé ou la couleur.` };
    }
    logger.error("setPlayerLookAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}

export async function renamePlayerAction(
  id: string,
  input: unknown,
): Promise<PlayerActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = playerNameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Prénom invalide",
    };
  }

  try {
    await renamePlayer(id, parsed.data.name);
    revalidatePlayerSurfaces(id);
    return { ok: true };
  } catch (err) {
    if (err instanceof PlayerNameTakenError) {
      return {
        ok: false,
        error: `« ${err.other.name} » est déjà dans le carnet. C'est la même personne ? Fusionne-les.`,
        takenBy: err.other,
      };
    }
    logger.error("renamePlayerAction", { err });
    return { ok: false, error: "Erreur lors du renommage." };
  }
}

export async function mergePlayersAction(
  input: unknown,
): Promise<PlayerActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = mergePlayersSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Fusion invalide",
    };
  }
  const { sourceId, targetId } = parsed.data;

  // Les deux fiches doivent exister — et on a besoin des prénoms pour
  // expliquer un refus en français plutôt qu'avec des identifiants.
  const [source, target] = await Promise.all([
    getPlayerDetail(sourceId),
    getPlayerDetail(targetId),
  ]);
  if (!source || !target) return { ok: false, error: "Ami introuvable." };

  try {
    await mergePlayers(sourceId, targetId);
    revalidatePlayerSurfaces(targetId);
    return { ok: true };
  } catch (err) {
    if (err instanceof PlayerMergeConflictError) {
      return {
        ok: false,
        error:
          mergeBlocker(source.name, target.name, err.sharedPlays) ??
          "Fusion impossible.",
      };
    }
    logger.error("mergePlayersAction", { err });
    return { ok: false, error: "Erreur lors de la fusion." };
  }
}

export async function deletePlayerAction(
  id: string,
): Promise<PlayerActionResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  try {
    await deletePlayer(id);
    revalidatePlayerSurfaces();
    return { ok: true };
  } catch (err) {
    if (err instanceof PlayerHasLoanError) {
      return {
        ok: false,
        error: `${err.message} Marque-le comme rendu d'abord (Mes listes → Prêts).`,
      };
    }
    logger.error("deletePlayerAction", { err });
    return { ok: false, error: "Erreur lors de la suppression." };
  }
}
