// Server Action pour créer un jeu depuis le formulaire client.
//
// Pipeline :
//   1. Auth check (refus si pas de session)
//   2. Validation Zod (défense en profondeur — le client valide aussi)
//   3. Insertion en DB via server/games.createGame()
//   4. Invalidation du cache /library
//   5. Retour structuré { ok, id } | { ok, error }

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
  findExistingBggIds,
  findGameByBggId,
} from "@/server/games";
import { bggUsernameSchema, gameFormSchema } from "@/lib/validation/game";
import { logger } from "@/lib/logger";

export async function createGameAction(
  input: unknown,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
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
    revalidatePath("/library");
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

export async function importFromBggAction(
  bggId: number,
  options: { wishlist?: boolean; name?: string } = {},
):
  Promise<
    | { ok: true; id: string; wishlist: boolean }
    | { ok: false; error: string; existingId?: string }
  > {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  if (!Number.isInteger(bggId) || bggId <= 0) {
    return { ok: false, error: "ID BGG invalide" };
  }

  // Dédup : si on l'a déjà importé, on retourne l'existant.
  const existing = await findGameByBggId(bggId);
  if (existing) {
    return {
      ok: false,
      error: `« ${existing.name} » est déjà dans ta bibliothèque.`,
      existingId: existing.id,
    };
  }

  try {
    const details = await getGameDetails(bggId);
    if (!details || !details.name) {
      return { ok: false, error: "Jeu introuvable sur BGG." };
    }
    const wishlist = options.wishlist === true;
    // Le nom qu'on a choisi dans la recherche est souvent un nom
    // alternatif — « Les Aventuriers du Rail » plutôt que « Ticket to
    // Ride ». On le garde, mais seulement s'il fait partie des noms que
    // BGG connaît pour ce jeu : rien d'arbitraire n'entre en base.
    const knownNames = [details.name, ...details.alternateNames];
    const name =
      typeof options.name === "string" && knownNames.includes(options.name)
        ? options.name
        : details.name;
    const { id } = await createGameFromBgg({ ...details, name }, { wishlist });
    revalidatePath("/library");
    revalidatePath("/wishlist");
    return { ok: true, id, wishlist };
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
    const existingIds = await findExistingBggIds(wanted.map((c) => c.bggId));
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

    revalidatePath("/library");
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
