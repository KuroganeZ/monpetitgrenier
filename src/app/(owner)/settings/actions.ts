// Server Actions pour la page Paramètres : CRUD des tags + seed,
// renommage des rangements, mise à jour depuis BGG.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { gameTypeFormSchema } from "@/lib/validation/game-type";
import { storageRenameSchema } from "@/lib/validation/storage-location";
import { planStorageRename } from "@/lib/storage-locations";
import {
  createGameType,
  deleteGameType,
  getGameTypeByNameAndCategory,
  seedDefaultGameTypes,
  updateGameType,
} from "@/server/game-types";
import {
  listBggGames,
  listTagsForBgg,
  listStorageLocations,
  renameStorageLocation,
  tagGameFromBgg,
  updateGameFromBgg,
} from "@/server/games";
import { BggAuthError, getGameDetailsBatch } from "@/lib/bgg";
import { logger } from "@/lib/logger";
import { disableLibraryShare, renewLibraryShareCode } from "@/server/library-share";
import { disableGiftList, renewGiftListCode } from "@/server/gift-list";

type ActionResult = { ok: true } | { ok: false; error: string };

async function requireAuth(): Promise<
  | { ok: false; error: string }
  | { ok: true; userId: string }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié." };
  }
  return { ok: true, userId: session.user.id };
}

export async function createGameTypeAction(
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  const parsed = gameTypeFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  // Unicité sur (name, category) — un même nom est OK dans une autre
  // catégorie.
  const existing = await getGameTypeByNameAndCategory(
    parsed.data.name,
    parsed.data.category,
  );
  if (existing) {
    return {
      ok: false,
      error: "Ce tag existe déjà dans cette catégorie.",
    };
  }

  try {
    await createGameType({
      name: parsed.data.name,
      category: parsed.data.category,
      emoji: parsed.data.emoji || null,
    });
    revalidatePath("/settings");
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("createGameTypeAction", { err });
    return { ok: false, error: "Erreur lors de la création." };
  }
}

export async function updateGameTypeAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  const parsed = gameTypeFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }

  // Conflit potentiel avec un AUTRE tag (même name+category, id différent).
  const existing = await getGameTypeByNameAndCategory(
    parsed.data.name,
    parsed.data.category,
  );
  if (existing && existing.id !== id) {
    return {
      ok: false,
      error: "Un autre tag a déjà ce nom dans cette catégorie.",
    };
  }

  try {
    await updateGameType(id, {
      name: parsed.data.name,
      category: parsed.data.category,
      emoji: parsed.data.emoji || null,
    });
    revalidatePath("/settings");
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("updateGameTypeAction", { err });
    return { ok: false, error: "Erreur lors de la modification." };
  }
}

export async function deleteGameTypeAction(
  id: string,
): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  try {
    await deleteGameType(id);
    revalidatePath("/settings");
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true };
  } catch (err) {
    logger.error("deleteGameTypeAction", { err });
    return { ok: false, error: "Erreur lors de la suppression." };
  }
}

/**
 * Charge les 56 tags par défaut. DESTRUCTIF : supprime tous les tags
 * existants puis insère les défauts. Les associations Game ↔ Tag sont
 * perdues. À confirmer côté UI avant d'appeler.
 */
export async function seedDefaultGameTypesAction(): Promise<
  ActionResult & { count?: number }
> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  try {
    const { count } = await seedDefaultGameTypes();
    revalidatePath("/settings");
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true, count };
  } catch (err) {
    logger.error("seedDefaultGameTypesAction", { err });
    return { ok: false, error: "Erreur lors du chargement des défauts." };
  }
}

/**
 * Renomme un rangement, ou le fond dans un autre si le nouveau nom est
 * déjà pris (à la casse près). Le composant a prévenu avant une fusion ;
 * ici on recalcule le plan sur les rangements actuels.
 */
export async function renameStorageLocationAction(
  input: unknown,
): Promise<
  | { ok: true; kind: "same" | "rename" | "merge"; target: string; moved: number }
  | { ok: false; error: string }
> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  const parsed = storageRenameSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides.",
    };
  }
  const { from, to } = parsed.data;

  try {
    const plan = planStorageRename(await listStorageLocations(), from, to);
    if (plan.kind === "same") {
      return { ok: true, kind: "same", target: from, moved: 0 };
    }
    const moved = await renameStorageLocation(from, plan.target);
    // Le rangement s'affiche aussi sur les fiches : tout le layout.
    revalidatePath("/", "layout");
    return { ok: true, kind: plan.kind, target: plan.target, moved };
  } catch (err) {
    logger.error("renameStorageLocationAction", { err });
    return { ok: false, error: "Erreur lors du renommage." };
  }
}

/**
 * « Mettre à jour depuis BGG » : pour chaque jeu importé de BGG, récupère
 * la note BGG et, s'il en manquait une, la vignette. Via /thing par lots
 * de 20 (getGameDetailsBatch). Pose aussi les tags suggérés par BGG sur
 * les jeux qui n'en ont aucun (lib/bgg-tags.ts). Ne touche à aucune
 * saisie perso ; relançable sans risque.
 */
export async function refreshFromBggAction(): Promise<
  | { ok: true; rated: number; thumbnails: number; tagged: number; missing: number }
  | { ok: false; error: string }
> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;

  try {
    const games = await listBggGames();
    if (games.length === 0) {
      return { ok: true, rated: 0, thumbnails: 0, tagged: 0, missing: 0 };
    }

    const details = await getGameDetailsBatch(games.map((g) => g.bggId));
    const byBggId = new Map(details.map((d) => [d.bggId, d]));

    const tags = await listTagsForBgg();
    let rated = 0;
    let thumbnails = 0;
    let tagged = 0;
    let missing = 0;
    for (const g of games) {
      const d = byBggId.get(g.bggId);
      if (!d) {
        missing++;
        continue;
      }
      const newThumb = g.thumbnailUrl == null && d.thumbnailUrl ? d.thumbnailUrl : undefined;
      await updateGameFromBgg(g.id, {
        bggRating: d.bggRating,
        bestPlayers: d.bestPlayers,
        thumbnailUrl: newThumb,
      });
      if (d.bggRating != null) rated++;
      if (newThumb) thumbnails++;
      if (g.tagCount === 0 && (await tagGameFromBgg(g.id, d, tags)) > 0) tagged++;
    }

    revalidatePath("/", "layout");
    return { ok: true, rated, thumbnails, tagged, missing };
  } catch (err) {
    if (err instanceof BggAuthError) {
      return { ok: false, error: err.message };
    }
    logger.error("refreshFromBggAction", { err });
    return { ok: false, error: "Mise à jour depuis BGG impossible. Réessaie." };
  }
}

/**
 * Ouvre le partage de la ludothèque, ou le renouvelle : nouveau lien, et
 * les anciens cessent de marcher.
 */
export async function renewLibraryShareAction(): Promise<
  { ok: true; shareCode: string } | { ok: false; error: string }
> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;
  try {
    const shareCode = await renewLibraryShareCode(ctx.userId);
    revalidatePath("/settings");
    return { ok: true, shareCode };
  } catch (err) {
    logger.error("renewLibraryShareAction", { err });
    return { ok: false, error: "Le lien n'a pas pu être créé." };
  }
}

/** Coupe le partage de la ludothèque. */
export async function disableLibraryShareAction(): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;
  try {
    await disableLibraryShare(ctx.userId);
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    logger.error("disableLibraryShareAction", { err });
    return { ok: false, error: "Le partage n'a pas pu être coupé." };
  }
}

/**
 * Ouvre la liste de cadeaux, ou renouvelle son lien. Les réservations des
 * proches restent (cf. server/gift-list.ts).
 */
export async function renewGiftListAction(): Promise<
  { ok: true; shareCode: string } | { ok: false; error: string }
> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;
  try {
    const shareCode = await renewGiftListCode(ctx.userId);
    revalidatePath("/settings");
    return { ok: true, shareCode };
  } catch (err) {
    logger.error("renewGiftListAction", { err });
    return { ok: false, error: "Le lien n'a pas pu être créé." };
  }
}

/** Coupe le lien de la liste de cadeaux. */
export async function disableGiftListAction(): Promise<ActionResult> {
  const ctx = await requireAuth();
  if (!ctx.ok) return ctx;
  try {
    await disableGiftList(ctx.userId);
    revalidatePath("/settings");
    return { ok: true };
  } catch (err) {
    logger.error("disableGiftListAction", { err });
    return { ok: false, error: "La liste n'a pas pu être coupée." };
  }
}
