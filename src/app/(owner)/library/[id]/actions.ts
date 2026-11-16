// Server Actions au niveau d'un jeu (détail).
//
// Ces actions servent à la fois la fiche /library/[id] ET la fiche
// /wishlist/[id] — elles sont ré-exportées depuis wishlist/[id]/actions.ts
// pour éviter la duplication.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  appendHouseRule,
  deleteGame,
  getGameById,
  linkExtensionToGame,
  setGamePlayedBefore,
  setPersonalRating,
  toggleGameWishlist,
  unlinkExtensionFromGame,
} from "@/server/games";
import { createPlay, deletePlay } from "@/server/plays";
import { bringGameBack, partGame } from "@/server/parted";
import { partedGameIdSchema } from "@/lib/validation/parted";
import {
  GameAlreadyLentError,
  GameNotLendableError,
  clearReturnNote,
  lendGame,
  returnLoan,
} from "@/server/loans";
import { regeneratePlayerAidShareCode } from "@/server/player-aid";
import {
  normalizePlayForDb,
  playFormSchema,
  playedBeforeSchema,
  type PlayFormValues,
} from "@/lib/validation/play";
import { gameRatingSchema } from "@/lib/validation/game";
import {
  lendGameSchema,
  loanIdSchema,
  returnLoanSchema,
} from "@/lib/validation/loan";
import { logger } from "@/lib/logger";
import { keepBotAnswerSchema, type KeepBotAnswer } from "@/lib/validation/rules-bot";
import { houseRuleFromAnswer } from "@/lib/rules-bot";
import { appendFaqEntry } from "@/server/player-aid";
import {
  gameVideoIdSchema,
  gameVideoSchema,
  type GameVideoInput,
} from "@/lib/validation/game-video";
import { addGameVideo, removeGameVideo } from "@/server/game-videos";

/**
 * Enregistre une partie hors soirée pour un jeu de la collection.
 * Refuse les jeux en wishlist (on ne joue pas un jeu qu'on ne possède
 * pas). Le contexte SOIREE n'est jamais créé ici (réservé au couplage
 * soirée, livrable 1c).
 */
export async function logPlayAction(
  gameId: string,
  input: PlayFormValues,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = playFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Saisie invalide." };
  }

  try {
    const game = await getGameById(gameId);
    if (!game) return { ok: false, error: "Jeu introuvable." };
    if (game.wishlist) {
      return { ok: false, error: "Ce jeu est en wishlist — pas encore joué." };
    }

    await createPlay(gameId, normalizePlayForDb(parsed.data));
    revalidatePath(`/library/${gameId}`);
    return { ok: true };
  } catch (err) {
    logger.error("logPlayAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}

/**
 * Supprime une partie du journal. Ne supprime que les parties hors soirée
 * (deletePlay refuse celles rattachées à une soirée — elles se dé-marquent
 * depuis la soirée).
 */
export async function deletePlayAction(
  playId: string,
  gameId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  try {
    const ok = await deletePlay(playId);
    if (!ok) {
      return {
        ok: false,
        error: "Cette partie vient d'une soirée — retire-la depuis la soirée.",
      };
    }
    revalidatePath(`/library/${gameId}`);
    return { ok: true };
  } catch (err) {
    logger.error("deletePlayAction", { err });
    return { ok: false, error: "Erreur lors de la suppression. Réessaie." };
  }
}

/**
 * « J'y ai déjà joué » sans date, ou retour en arrière. Aucune partie
 * n'est créée : le jeu cesse seulement d'être « jamais sorti ».
 */
export async function setPlayedBeforeAction(
  gameId: string,
  playedBefore: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = playedBeforeSchema.safeParse({ gameId, playedBefore });
  if (!parsed.success) {
    return { ok: false, error: "Saisie invalide." };
  }

  try {
    await setGamePlayedBefore(parsed.data.gameId, parsed.data.playedBefore);
    revalidatePath(`/library/${gameId}`);
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    logger.error("setPlayedBeforeAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}

/**
 * Note perso posée d'un geste (appui long sur une boîte, fiche du jeu).
 * null efface la note. Ne touche ni au commentaire ni au prix.
 */
export async function setRatingAction(
  gameId: string,
  rating: number | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = gameRatingSchema.safeParse({ gameId, rating });
  if (!parsed.success) {
    return { ok: false, error: "Note invalide." };
  }

  try {
    await setPersonalRating(
      parsed.data.gameId,
      parsed.data.rating,
      session.user.id,
    );
    revalidatePath(`/library/${gameId}`);
    revalidatePath(`/wishlist/${gameId}`);
    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    logger.error("setRatingAction", { err });
    return { ok: false, error: "La note n'a pas été enregistrée. Réessaie." };
  }
}

/**
 * Révoque le lien de partage de l'aide de jeu (nouveau shareCode : les
 * anciens liens/QR cessent de fonctionner). Retourne le nouveau code.
 */
export async function regenerateAidShareCodeAction(
  gameId: string,
): Promise<{ ok: true; shareCode: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  try {
    const shareCode = await regeneratePlayerAidShareCode(gameId);
    if (!shareCode) return { ok: false, error: "Aide introuvable." };
    revalidatePath(`/library/${gameId}`);
    return { ok: true, shareCode };
  } catch (err) {
    logger.error("regenerateAidShareCodeAction", { err });
    return { ok: false, error: "Erreur lors de la régénération." };
  }
}

export async function deleteGameAction(
  id: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "Non authentifié" };
  }

  try {
    const result = await deleteGame(id);
    if (result.ok) {
      revalidatePath("/");
      revalidatePath("/wishlist");
    }
    return result;
  } catch (err) {
    logger.error("deleteGameAction", { err });
    return { ok: false, reason: "Erreur lors de la suppression. Réessaie." };
  }
}

/**
 * Lie un Game comme extension d'un autre Game (jeu de base).
 *
 * Validations métier dans linkExtensionToGame (profondeur 1, pas de
 * self-référence, etc.) — on remonte juste le résultat au client.
 *
 * Revalide les fiches du parent ET de l'extension (les deux changent
 * d'affichage : le parent gagne une extension, l'extension affiche
 * "Extension de…").
 */
export async function linkExtensionAction(
  parentId: string,
  extensionId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  try {
    const result = await linkExtensionToGame(parentId, extensionId);
    if (!result.ok) return { ok: false, error: result.reason };
    revalidatePath(`/library/${parentId}`);
    revalidatePath(`/library/${extensionId}`);
    revalidatePath(`/wishlist/${parentId}`);
    revalidatePath(`/wishlist/${extensionId}`);
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("linkExtensionAction", { err });
    return { ok: false, error: "Erreur lors de la liaison." };
  }
}

/** Délie une extension de son jeu de base. */
export async function unlinkExtensionAction(
  extensionId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  try {
    await unlinkExtensionFromGame(extensionId);
    revalidatePath(`/library/${extensionId}`);
    revalidatePath(`/wishlist/${extensionId}`);
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("unlinkExtensionAction", { err });
    return { ok: false, error: "Erreur lors du déliage." };
  }
}

/**
 * Bascule un jeu entre la bibliothèque (collection) et la wishlist.
 * Idempotent : un second appel remet dans l'état initial.
 *
 * Retourne le nouveau statut wishlist pour que le client puisse
 * rediriger vers l'URL canonique correspondante (/library/[id] ou
 * /wishlist/[id]).
 */
export async function toggleWishlistAction(
  id: string,
): Promise<
  { ok: true; wishlist: boolean } | { ok: false; error: string }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  try {
    const { wishlist } = await toggleGameWishlist(id);
    // Le statut a basculé : les deux listes et les deux URLs canoniques
    // sont impactées.
    revalidatePath("/");
    revalidatePath("/wishlist");
    revalidatePath("/listes");
    revalidatePath(`/library/${id}`);
    revalidatePath(`/wishlist/${id}`);
    return { ok: true, wishlist };
  } catch (err) {
    logger.error("toggleWishlistAction", { err });
    return {
      ok: false,
      error: "Erreur lors du déplacement. Réessaie.",
    };
  }
}

/**
 * Prête un jeu de la collection à un ami (menu ⋯ de la fiche → Prêter…).
 * L'emprunteur est retrouvé ou ajouté au carnet par son prénom.
 */
export async function lendGameAction(
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = lendGameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Prêt invalide",
    };
  }

  try {
    await lendGame({
      gameId: parsed.data.gameId,
      borrowerName: parsed.data.borrowerName,
      lentAt: new Date(parsed.data.lentAt),
    });
    revalidateLoanSurfaces(parsed.data.gameId);
    return { ok: true };
  } catch (err) {
    if (
      err instanceof GameAlreadyLentError ||
      err instanceof GameNotLendableError
    ) {
      return { ok: false, error: err.message };
    }
    logger.error("lendGameAction", { err });
    return { ok: false, error: "Erreur lors du prêt. Réessaie." };
  }
}

/** « Rendu ✓ » : depuis la fiche du jeu ou depuis Mes listes → Prêts.
 *  La note (« manque 2 cartes ») est facultative. */
export async function returnLoanAction(
  loanId: string,
  note: unknown = "",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }
  const parsed = returnLoanSchema.safeParse({ loanId, note });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Saisie invalide.",
    };
  }

  try {
    const loan = await returnLoan(
      parsed.data.loanId,
      parsed.data.note || null,
    );
    if (!loan) return { ok: false, error: "Prêt introuvable." };
    revalidateLoanSurfaces(loan.gameId);
    return { ok: true };
  } catch (err) {
    logger.error("returnLoanAction", { err });
    return { ok: false, error: "Erreur lors du retour. Réessaie." };
  }
}

/** « C'est réglé » : efface la note de retour affichée sur la fiche. */
export async function clearReturnNoteAction(
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }
  const parsed = loanIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Prêt invalide." };

  try {
    const loan = await clearReturnNote(parsed.data);
    if (!loan) return { ok: false, error: "Prêt introuvable." };
    revalidatePath(`/library/${loan.gameId}`);
    return { ok: true };
  } catch (err) {
    logger.error("clearReturnNoteAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}

/** Le jeu change de liste partout où on choisit ou compte ses jeux. */
function revalidatePartedSurfaces(gameId: string) {
  revalidatePath("/");
  revalidatePath("/listes");
  revalidatePath("/bilan");
  revalidatePath(`/library/${gameId}`);
}

/** « Je m'en suis séparé » : le jeu quitte la collection. */
export async function partGameAction(
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }
  const parsed = partedGameIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Jeu invalide." };

  try {
    const result = await partGame(parsed.data);
    if (result.ok) revalidatePartedSurfaces(parsed.data);
    return result;
  } catch (err) {
    logger.error("partGameAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}

/** « Il est revenu » : le jeu reprend sa place dans la collection. */
export async function bringGameBackAction(
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }
  const parsed = partedGameIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Jeu invalide." };

  try {
    const result = await bringGameBack(parsed.data);
    if (result.ok) revalidatePartedSurfaces(parsed.data);
    return result;
  } catch (err) {
    logger.error("bringGameBackAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement. Réessaie." };
  }
}

/** Le badge « Prêté » s'affiche sur l'accueil, la fiche et Mes listes ; le
 *  prêt peut aussi avoir ajouté l'emprunteur au carnet. */
function revalidateLoanSurfaces(gameId: string) {
  revalidatePath("/");
  revalidatePath("/listes");
  revalidatePath("/amis");
  revalidatePath(`/library/${gameId}`);
}

/**
 * Ajoute une vidéo des règles (lien YouTube) à un jeu.
 * Le lien est relu par gameVideoSchema : seuls YouTube et ses playlists
 * passent.
 */
export async function addGameVideoAction(
  input: GameVideoInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = gameVideoSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Lien invalide." };
  }
  try {
    const result = await addGameVideo(parsed.data);
    if (result.ok) revalidatePath(`/library/${parsed.data.gameId}`);
    return result;
  } catch (err) {
    logger.error("addGameVideoAction", { err });
    return { ok: false, error: "La vidéo n'a pas pu être ajoutée." };
  }
}

/** Retire une vidéo des règles. */
export async function removeGameVideoAction(
  videoId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = gameVideoIdSchema.safeParse(videoId);
  if (!parsed.success) return { ok: false, error: "Vidéo introuvable." };
  try {
    const gameId = await removeGameVideo(parsed.data);
    if (gameId) revalidatePath(`/library/${gameId}`);
    return { ok: true };
  } catch (err) {
    logger.error("removeGameVideoAction", { err });
    return { ok: false, error: "La vidéo n'a pas pu être retirée." };
  }
}

/**
 * Garde une réponse du bot de règles : dans la FAQ de l'aide de jeu, ou à
 * la fin des règles maison. La question au bot elle-même passe par la
 * route /library/[id]/bot, qui renvoie la réponse au fil de l'eau.
 */
export async function keepBotAnswerAction(
  input: KeepBotAnswer,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = keepBotAnswerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Réponse invalide." };
  const { gameId, question, answer, where } = parsed.data;
  try {
    const result =
      where === "faq"
        ? // La FAQ s'affiche en texte simple : sans le gras du Markdown.
          await appendFaqEntry(gameId, { q: question, a: answer.replace(/\*\*/g, "") })
        : await appendHouseRule(gameId, houseRuleFromAnswer(question, answer));
    if (result.ok) revalidatePath(`/library/${gameId}`);
    return result;
  } catch (err) {
    logger.error("keepBotAnswerAction", { err });
    return { ok: false, error: "Enregistrement impossible. Réessaie." };
  }
}
