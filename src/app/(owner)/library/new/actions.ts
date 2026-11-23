// Server Actions de l'ajout d'un jeu : saisie manuelle, import BGG après
// vérification, import d'une collection BGG entière.
//
// Pipeline (createGameAction) :
//   1. Auth check (refus si pas de session)
//   2. Validation Zod (défense en profondeur — le client valide aussi)
//   3. Insertion en DB via server/games.createGame()
//   4. Avec ?extensionOf= : liaison au jeu de base (linkAsExtension)
//   5. Invalidation du cache /library
//   6. Retour structuré { ok, id } | { ok, error }
//
// Les deux actions d'ajout reçoivent le jeu de base en premier argument,
// lié côté page par `.bind(null, …)`. Un argument lié reste modifiable
// par le client : il est validé comme le reste.

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import {
  BggAuthError,
  BggInvalidUsernameError,
  getBggCollection,
  getGameDetails,
  getGameDetailsBatch,
} from "@/lib/bgg";
import {
  createGame,
  createGameFromBgg,
  findGamesByBggIds,
  findGameByBggId,
  linkExtensionToGame,
} from "@/server/games";
import {
  bggUsernameSchema,
  extensionOfSchema,
  gameFormSchema,
} from "@/lib/validation/game";
import { logger } from "@/lib/logger";

/**
 * Lie le jeu tout juste créé à son jeu de base. Un refus (jeu de base
 * supprimé entre-temps…) n'annule pas l'ajout : le jeu reste rangé, seul
 * le lien manque, et il se pose aussi depuis la fiche.
 */
async function linkAsExtension(parentId: string, gameId: string) {
  const result = await linkExtensionToGame(parentId, gameId);
  if (!result.ok) {
    logger.warn("linkAsExtension", { parentId, gameId, reason: result.reason });
    return;
  }
  revalidatePath(`/library/${parentId}`);
  revalidatePath(`/wishlist/${parentId}`);
}

export async function createGameAction(
  extensionOf: string | null,
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parent = extensionOfSchema.safeParse(extensionOf);
  if (!parent.success) {
    return { ok: false, error: "Jeu de base invalide" };
  }

  const parsed = gameFormSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "Données invalides",
    };
  }

  try {
    const { id } = await createGame(parsed.data, session.user.id);
    if (parent.data) await linkAsExtension(parent.data, id);
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true, id };
  } catch (err) {
    logger.error("createGameAction", { err });
    return {
      ok: false,
      error: "Erreur lors de l'enregistrement. Réessaie.",
    };
  }
}

/**
 * Ajout d'un jeu BGG après l'étape « Vérifie » (/library/new/bgg/[bggId]).
 *
 * Le formulaire porte ce que l'utilisateur a vu et pu corriger : il est
 * validé comme une saisie manuelle. Les détails BGG (relus depuis le cache
 * 24 h, pas de second appel réseau en pratique) ne fournissent que ce qu'il
 * ne voit pas : note BGG et vignette.
 *
 * Lié côté page : `importFromBggAction.bind(null, bggId, extensionOf)`.
 */
export async function importFromBggAction(
  bggId: number,
  extensionOf: string | null,
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  if (!Number.isInteger(bggId) || bggId <= 0) {
    return { ok: false, error: "ID BGG invalide" };
  }

  const parent = extensionOfSchema.safeParse(extensionOf);
  if (!parent.success) {
    return { ok: false, error: "Jeu de base invalide" };
  }

  const parsed = gameFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Données invalides",
    };
  }

  // Dédup : le jeu a pu être ajouté entre l'ouverture de la page et l'envoi.
  const existing = await findGameByBggId(bggId);
  if (existing) {
    return {
      ok: false,
      error: `« ${existing.name} » est déjà dans ta bibliothèque.`,
    };
  }

  try {
    const details = await getGameDetails(bggId);
    if (!details || !details.name) {
      return { ok: false, error: "Jeu introuvable sur BGG." };
    }
    // La vignette n'a de sens que si l'image est restée celle de BGG.
    const keepsBggImage = parsed.data.imageUrl === (details.imageUrl ?? "");
    const { id } = await createGame(parsed.data, session.user.id, {
      bggId,
      bggRating: details.bggRating,
      bestPlayers: details.bestPlayers,
      thumbnailUrl: keepsBggImage ? details.thumbnailUrl : null,
    });
    if (parent.data) await linkAsExtension(parent.data, id);
    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true, id };
  } catch (err) {
    if (err instanceof BggAuthError) {
      return { ok: false, error: err.message };
    }
    logger.error("importFromBggAction", { err });
    return {
      ok: false,
      error: "Erreur lors de l'import depuis BGG. Réessaie.",
    };
  }
}

type CollectionImportResult =
  | { ok: true; imported: number; skipped: number; failed: number }
  | { ok: false; error: string };

/**
 * Importe toute la collection BGG d'un utilisateur (possédés + wishlist).
 * Dédup par bggId. Détails récupérés en batch. Retourne un résumé chiffré.
 *
 * ponytail: boucle de création séquentielle — OK pour une collection perso
 * (dizaines/centaines de jeux, opération ponctuelle). Plafond : au-delà,
 * paralléliser par petits lots ou passer en job de fond.
 */
export async function importBggCollectionAction(
  username: string,
): Promise<CollectionImportResult> {
  const session = await auth();
  if (!session?.user?.id) return { ok: false, error: "Non authentifié" };

  const parsed = bggUsernameSchema.safeParse(username);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Pseudo BGG invalide",
    };
  }

  try {
    const collection = await getBggCollection(parsed.data);
    // On ne garde que les jeux possédés ou en wishlist.
    const wanted = collection.filter((c) => c.owned || c.wishlist);
    if (wanted.length === 0) {
      return { ok: true, imported: 0, skipped: 0, failed: 0 };
    }

    // Dédup : exclure les jeux déjà présents (par bggId). La dédup
    // intra-collection (doublons de collid) est faite par parseCollectionXml.
    const existingIds = await findGamesByBggIds(wanted.map((c) => c.bggId));
    const toImport = wanted.filter((c) => !existingIds.has(c.bggId));
    const skipped = wanted.length - toImport.length;

    if (toImport.length === 0) {
      return { ok: true, imported: 0, skipped, failed: 0 };
    }

    const details = await getGameDetailsBatch(toImport.map((c) => c.bggId));
    const detailsById = new Map(details.map((d) => [d.bggId, d]));

    let imported = 0;
    let failed = 0;

    // Créations par lots de 5 en parallèle : une grosse collection (200
    // jeux) tient dans ~40 vagues au lieu de 200 allers-retours en série.
    // allSettled : un échec unitaire (contrainte, collision rare de slug
    // entre deux créations concurrentes) n'interrompt pas le lot.
    const CREATE_CONCURRENCY = 5;
    for (let i = 0; i < toImport.length; i += CREATE_CONCURRENCY) {
      const chunk = toImport.slice(i, i + CREATE_CONCURRENCY);
      const results = await Promise.allSettled(
        chunk.map((c) => {
          const d = detailsById.get(c.bggId);
          if (!d || !d.name) return Promise.reject(new Error("no-details"));
          // Possédé prime sur wishlist si les deux flags sont posés.
          return createGameFromBgg(d, { wishlist: !c.owned && c.wishlist });
        }),
      );
      for (const r of results) {
        if (r.status === "fulfilled") imported++;
        else failed++;
      }
    }

    revalidatePath("/");
    revalidatePath("/wishlist");
    return { ok: true, imported, skipped, failed };
  } catch (err) {
    if (err instanceof BggAuthError) {
      return { ok: false, error: err.message };
    }
    if (err instanceof BggInvalidUsernameError) {
      return {
        ok: false,
        error: "Pseudo BGG introuvable. Vérifie l'orthographe.",
      };
    }
    logger.error("importBggCollectionAction", { err });
    return { ok: false, error: "Import de la collection impossible. Réessaie plus tard." };
  }
}
