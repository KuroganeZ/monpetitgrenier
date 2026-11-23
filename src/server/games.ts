// Accès serveur aux jeux. SEUL module autorisé à toucher Prisma pour les jeux.
//
// Convention :
//   - Fonctions read-only ici (listGames, getGameById)
//   - Fonctions write ici aussi (createGame), mais appelées UNIQUEMENT depuis
//     une Server Action (qui fait l'auth check et la validation).

import "server-only";
import type { Prisma } from "@prisma/client";
import { GameSource } from "@prisma/client";
import type { ScoreDirection } from "@prisma/client";
import type { GameTypeCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { listRulebookFiles, removeRulebookFiles } from "@/server/rulebooks";
import type { BggGameDetails } from "@/lib/bgg";
import { suggestTagIds, type BggTagSource, type ExistingTag } from "@/lib/bgg-tags";
import { slugify } from "@/lib/slug";
import {
  sortStorageLocations,
  type StorageLocation,
} from "@/lib/storage-locations";
import { normalizeForDb, type GameFormValues } from "@/lib/validation/game";
import {
  getLastPlayedAt,
  getPlayCount,
} from "@/server/plays";

// Type utilisé partout où on manipule un jeu côté UI.
// Inclut :
//   - personalNote : note + commentaire perso de l'owner
//   - types        : tags catégorisés
//   - parentGame   : (select étroit) si le jeu est une extension, info
//                    minimale du jeu de base pour afficher "Extension de X"
//   - extensions   : la liste des extensions liées (vide si c'est lui-
//                    même une extension, ou si pas d'extensions)
//   - loans        : le prêt EN COURS s'il y en a un (0 ou 1 élément, cf.
//                    index "Loan_one_active_per_game") — badge « Prêté »
export type GameWithNote = Prisma.GameGetPayload<{
  include: {
    personalNote: true;
    types: true;
    parentGame: { select: { id: true; name: true; wishlist: true } };
    extensions: {
      include: { types: true; personalNote: true };
      orderBy: { name: "asc" };
    };
    loans: {
      where: { returnedAt: null };
      select: { id: true; lentAt: true; player: { select: { name: true } } };
    };
  };
}>;

const GAME_INCLUDE = {
  personalNote: true,
  types: true,
  parentGame: { select: { id: true, name: true, wishlist: true } },
  extensions: {
    where: { partedAt: null },
    include: { types: true, personalNote: true },
    orderBy: { name: "asc" as const },
  },
  loans: {
    where: { returnedAt: null },
    select: { id: true, lentAt: true, player: { select: { name: true } } },
  },
} satisfies Prisma.GameInclude;

/**
 * Liste les jeux, avec filtre optionnel sur `wishlist`.
 * - `wishlist: false` → uniquement les jeux possédés (bibliothèque)
 * - `wishlist: true`  → uniquement les jeux en wishlist
 * - filtre absent     → tous les jeux confondus
 *
 * Jamais les jeux partis (cf. server/parted.ts) : ils ont leur liste.
 */
export async function listGames(
  filter?: { wishlist?: boolean },
): Promise<GameWithNote[]> {
  return db.game.findMany({
    where: {
      partedAt: null,
      ...(filter?.wishlist != null ? { wishlist: filter.wishlist } : {}),
    },
    orderBy: { name: "asc" },
    include: GAME_INCLUDE,
  });
}

export async function getGameById(id: string): Promise<GameWithNote | null> {
  return db.game.findUnique({
    where: { id },
    include: GAME_INCLUDE,
  });
}

export type GamePlayStats = {
  /** Nombre total de parties (soirée + hors soirée), source Play. */
  totalPlayed: number;
  /**
   * Moyenne des notes (1-5) des parties de soirée notées. null si aucune.
   * Seules les parties de soirée portent une note en l'état (les parties
   * du journal hors soirée n'ont pas de note en 1a).
   */
  averageRating: number | null;
  /** Nombre de parties notées ayant contribué à la moyenne. */
  ratedCount: number;
  /** Date de la dernière partie (source Play). null si jamais joué. */
  lastPlayedAt: Date | null;
};

/**
 * Stats agrégées sur les parties jouées de ce jeu. Utilisé en haut de la
 * page fiche pour donner un aperçu chiffré ("Joué 5 fois · ★4.2 (3 notes)
 * · Dernière partie il y a 3 semaines").
 *
 * totalPlayed / lastPlayedAt viennent de Play (journal complet). La moyenne
 * des notes reste tirée des parties de soirée, seules notées à ce stade.
 * Les jeux jamais joués retournent { totalPlayed: 0, ... null }.
 */
export async function getGamePlayStats(
  gameId: string,
): Promise<GamePlayStats> {
  const [totalPlayed, lastPlayedAt, aggregates, ratedCount] =
    await Promise.all([
      getPlayCount(gameId),
      getLastPlayedAt(gameId),
      db.nightGame.aggregate({
        where: { gameId, wasPlayed: true, rating: { not: null } },
        _avg: { rating: true },
      }),
      db.nightGame.count({
        where: { gameId, wasPlayed: true, rating: { not: null } },
      }),
    ]);
  return {
    totalPlayed,
    averageRating: aggregates._avg.rating,
    ratedCount,
    lastPlayedAt,
  };
}

export type GamePlaySession = {
  nightGameId: string;
  nightId: string;
  nightTitle: string;
  nightDate: Date;
  winner: { id: string; name: string } | null;
  rating: number | null;
  playNote: string | null;
  playerScores: Array<{
    participantId: string;
    score: number;
    participantName: string;
  }>;
};

/**
 * Historique des parties d'un jeu, plus récente en premier. Retourne au
 * plus `take` lignes. Affiché en bas de la fiche jeu pour rappeler les
 * vraies parties (avec gagnant, note, scores, commentaire).
 */
export async function getGamePlayHistory(
  gameId: string,
  take = 10,
): Promise<GamePlaySession[]> {
  const rows = await db.nightGame.findMany({
    where: { gameId, wasPlayed: true },
    orderBy: { night: { date: "desc" } },
    take,
    select: {
      id: true,
      nightId: true,
      rating: true,
      playNote: true,
      night: { select: { title: true, date: true } },
      winnerParticipant: { select: { id: true, name: true } },
      playerScores: {
        select: {
          participantId: true,
          score: true,
          participant: { select: { name: true } },
        },
        orderBy: { score: "desc" },
      },
    },
  });
  return rows.map((r) => ({
    nightGameId: r.id,
    nightId: r.nightId,
    nightTitle: r.night.title,
    nightDate: r.night.date,
    winner: r.winnerParticipant,
    rating: r.rating,
    playNote: r.playNote,
    playerScores: r.playerScores.map((s) => ({
      participantId: s.participantId,
      score: s.score,
      participantName: s.participant.name,
    })),
  }));
}

/** Trouve un slug libre en suffixant -2, -3, ... si besoin. */
async function findFreeSlug(base: string): Promise<string> {
  let candidate = base;
  let suffix = 2;
  while (
    await db.game.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

/**
 * Crée un jeu depuis le formulaire et éventuellement une note personnelle
 * associée. À appeler depuis une Server Action qui a déjà fait l'auth +
 * validation.
 *
 * `bgg` : le jeu vient de l'étape « Vérifie » d'un import BGG. Le
 * formulaire porte ce que l'utilisateur a pu corriger ; on y ajoute ce
 * qu'il ne voit pas (id, note BGG, vignette) pour garder le lien avec BGG.
 */
export async function createGame(
  input: GameFormValues,
  ownerId: string,
  bgg?: {
    bggId: number;
    bggRating: number | null;
    bestPlayers: number[];
    thumbnailUrl: string | null;
  },
): Promise<{ id: string }> {
  const data = normalizeForDb(input);
  const slug = await findFreeSlug(slugify(data.name));

  const hasNote =
    data.rating != null || data.comment != null || data.priceCents != null;

  const created = await db.$transaction(async (tx) => {
    const game = await tx.game.create({
      data: {
        name: data.name,
        slug,
        source: bgg ? GameSource.BGG : GameSource.MANUAL,
        bggId: bgg?.bggId,
        bggRating: bgg?.bggRating,
        bestPlayers: bgg?.bestPlayers,
        thumbnailUrl: bgg?.thumbnailUrl,
        minPlayers: data.minPlayers,
        maxPlayers: data.maxPlayers,
        durationMin: data.durationMin,
        durationMax: data.durationMax,
        complexity: data.complexity,
        minAge: data.minAge,
        setupMinutes: data.setupMinutes,
        explainMinutes: data.explainMinutes,
        storageLocation: data.storageLocation,
        description: data.description,
        rules: data.rules,
        publisher: data.publisher,
        designer: data.designer,
        wishlist: data.wishlist,
        imageUrl: data.imageUrl,
        types: data.typeIds.length
          ? { connect: data.typeIds.map((id) => ({ id })) }
          : undefined,
      },
      select: { id: true },
    });

    if (hasNote) {
      await tx.personalGameNote.create({
        data: {
          userId: ownerId,
          gameId: game.id,
          rating: data.rating,
          comment: data.comment,
          priceCents: data.priceCents,
        },
      });
    }

    return game;
  });

  return { id: created.id };
}

/**
 * Met à jour un jeu existant + sa note personnelle.
 * - Si le nom change, on régénère le slug (en cherchant un slug libre).
 * - Note perso : upsert si note/commentaire/prix présent, delete sinon
 *   (sauf si une priorité d'envie la garde en vie).
 */
export async function updateGame(
  id: string,
  input: GameFormValues,
  ownerId: string,
): Promise<{ id: string }> {
  const data = normalizeForDb(input);

  const existing = await db.game.findUnique({
    where: { id },
    select: { name: true },
  });
  if (!existing) throw new Error("Jeu introuvable");

  const slug =
    existing.name === data.name ? undefined : await findFreeSlug(slugify(data.name));

  const hasNote =
    data.rating != null || data.comment != null || data.priceCents != null;

  await db.$transaction(async (tx) => {
    await tx.game.update({
      where: { id },
      data: {
        name: data.name,
        ...(slug !== undefined ? { slug } : {}),
        minPlayers: data.minPlayers,
        maxPlayers: data.maxPlayers,
        durationMin: data.durationMin,
        durationMax: data.durationMax,
        complexity: data.complexity,
        minAge: data.minAge,
        setupMinutes: data.setupMinutes,
        explainMinutes: data.explainMinutes,
        storageLocation: data.storageLocation,
        description: data.description,
        rules: data.rules,
        publisher: data.publisher,
        designer: data.designer,
        wishlist: data.wishlist,
        imageUrl: data.imageUrl,
        // set: remplace les types par la nouvelle liste (utile aussi pour
        // vider via [] si l'utilisateur a tout décoché).
        types: { set: data.typeIds.map((id) => ({ id })) },
      },
    });

    if (hasNote) {
      await tx.personalGameNote.upsert({
        where: { gameId: id },
        update: {
          rating: data.rating,
          comment: data.comment,
          priceCents: data.priceCents,
          userId: ownerId,
        },
        create: {
          gameId: id,
          userId: ownerId,
          rating: data.rating,
          comment: data.comment,
          priceCents: data.priceCents,
        },
      });
    } else {
      // Plus de note, de commentaire ni de prix. La priorité d'envie, qui
      // ne passe pas par ce formulaire (Mes listes → Priorité et prix),
      // survit : on ne supprime la ligne que si elle n'en a pas.
      await tx.personalGameNote.deleteMany({
        where: { gameId: id, wishPriority: null },
      });
      await tx.personalGameNote.updateMany({
        where: { gameId: id },
        data: { rating: null, comment: null, priceCents: null },
      });
    }
  });

  return { id };
}

/**
 * Pose (ou efface) la note perso d'un jeu, et rien d'autre : commentaire,
 * prix et autres champs de la note restent tels quels. Contrairement à
 * updateGame, effacer la note ne supprime jamais la ligne.
 */
export async function setPersonalRating(
  gameId: string,
  rating: number | null,
  ownerId: string,
): Promise<void> {
  if (rating == null) {
    // Pas de note à effacer si le jeu n'a pas encore de ligne : inutile
    // d'en créer une vide.
    await db.personalGameNote.updateMany({
      where: { gameId },
      data: { rating: null },
    });
    return;
  }
  await db.personalGameNote.upsert({
    where: { gameId },
    update: { rating },
    create: { gameId, userId: ownerId, rating },
  });
}

/** Jeux importés de BGG, pour « Mettre à jour depuis BGG ». */
/**
 * Résumé pour la carte BoardGameGeek des Paramètres : combien de jeux
 * viennent de BGG, et quand le dernier a été ajouté. On n'enregistre pas
 * la date des imports : la création du jeu le plus récent en tient lieu.
 */
export async function getBggSummary(): Promise<{
  count: number;
  lastAddedAt: Date | null;
}> {
  const { _count, _max } = await db.game.aggregate({
    where: { bggId: { not: null } },
    _count: true,
    _max: { createdAt: true },
  });
  return { count: _count, lastAddedAt: _max.createdAt };
}

export async function listBggGames(): Promise<
  Array<{ id: string; bggId: number; thumbnailUrl: string | null; tagCount: number }>
> {
  const rows = await db.game.findMany({
    where: { bggId: { not: null } },
    select: { id: true, bggId: true, thumbnailUrl: true, _count: { select: { types: true } } },
  });
  return rows.flatMap((r) =>
    r.bggId === null
      ? []
      : [{ id: r.id, bggId: r.bggId, thumbnailUrl: r.thumbnailUrl, tagCount: r._count.types }],
  );
}

/** Les tags de la ludothèque, pour les traduire depuis BGG (lib/bgg-tags.ts). */
export async function listTagsForBgg(): Promise<ExistingTag[]> {
  return db.gameType.findMany({ select: { id: true, name: true, category: true } });
}

/**
 * Tags automatiques : pose sur un jeu SANS tag ceux que BGG suggère.
 * Un jeu déjà tagué n'est jamais touché : ses tags sont un choix. Rend le
 * nombre de tags posés.
 */
export async function tagGameFromBgg(
  gameId: string,
  details: BggTagSource,
  tags: ExistingTag[],
): Promise<number> {
  const ids = suggestTagIds(details, tags);
  if (ids.length === 0) return 0;
  const current = await db.game.findUnique({
    where: { id: gameId },
    select: { _count: { select: { types: true } } },
  });
  if (!current || current._count.types > 0) return 0;
  await db.game.update({
    where: { id: gameId },
    data: { types: { connect: ids.map((id) => ({ id })) } },
  });
  return ids.length;
}

/**
 * Rafraîchit ce qui vient de BGG sans toucher aux saisies perso : la note
 * BGG, les nombres de joueurs idéaux, et la vignette seulement si elle manquait (jeux importés avant la
 * colonne thumbnailUrl).
 */
export async function updateGameFromBgg(
  id: string,
  data: {
    bggRating: number | null;
    bestPlayers: number[];
    thumbnailUrl?: string;
  },
): Promise<void> {
  await db.game.update({ where: { id }, data });
}

/**
 * Jeu de base visé par `?extensionOf=` sur les pages d'ajout : le jeu
 * qu'on ajoute deviendra son extension. null si l'id ne mène à rien ou
 * vers une extension (profondeur 1, cf. linkExtensionToGame).
 */
export async function findExtensionParent(
  id: string,
): Promise<{ id: string; name: string } | null> {
  const game = await db.game.findUnique({
    where: { id },
    select: { id: true, name: true, parentGameId: true },
  });
  if (!game || game.parentGameId !== null) return null;
  return { id: game.id, name: game.name };
}

/** Jeu déjà importé depuis BGG (dédup de l'import unitaire). */
export async function findGameByBggId(
  bggId: number,
): Promise<{ id: string; name: string } | null> {
  return db.game.findUnique({
    where: { bggId },
    select: { id: true, name: true },
  });
}

/**
 * Parmi une liste d'ids BGG, retourne les jeux déjà présents en base,
 * indexés par id BGG. Sert à la dédup de l'import de collection et au
 * badge « Déjà dans ton grenier » de la recherche.
 */
export async function findGamesByBggIds(
  bggIds: number[],
): Promise<Map<number, { id: string; wishlist: boolean }>> {
  if (bggIds.length === 0) return new Map();
  const rows = await db.game.findMany({
    where: { bggId: { in: bggIds } },
    select: { id: true, bggId: true, wishlist: true },
  });
  const byBggId = new Map<number, { id: string; wishlist: boolean }>();
  for (const r of rows) {
    if (r.bggId !== null) byBggId.set(r.bggId, { id: r.id, wishlist: r.wishlist });
  }
  return byBggId;
}

/**
 * Crée un jeu à partir des détails BGG, sans étape de vérification.
 * Sert à l'import de collection ; l'ajout d'un jeu seul passe par
 * createGame (formulaire « Vérifie »).
 * Le caller doit avoir déjà vérifié qu'aucun Game avec ce bggId n'existe.
 *
 * `wishlist` pré-classe le jeu dans la wishlist (envie sur BGG).
 */
export async function createGameFromBgg(
  details: BggGameDetails,
  options: { wishlist?: boolean } = {},
): Promise<{ id: string }> {
  const slug = await findFreeSlug(slugify(details.name));

  const game = await db.game.create({
    data: {
      name: details.name,
      slug,
      source: GameSource.BGG,
      bggId: details.bggId,
      minPlayers: details.minPlayers,
      maxPlayers: details.maxPlayers,
      durationMin: details.minPlayTime,
      durationMax: details.maxPlayTime,
      complexity: details.complexity,
      bggRating: details.bggRating,
      bestPlayers: details.bestPlayers,
      minAge: details.minAge,
      description: details.description,
      imageUrl: details.imageUrl,
      thumbnailUrl: details.thumbnailUrl,
      publisher: details.publisher,
      designer: details.designer,
      wishlist: options.wishlist ?? false,
      // Tags suggérés par BGG, parmi ceux déjà créés (lib/bgg-tags.ts).
      types: { connect: suggestTagIds(details, await listTagsForBgg()).map((id) => ({ id })) },
    },
    select: { id: true },
  });
  return game;
}

// ──────────────────────────────────────────────────────────────────────────
//   Extensions (relation Game ↔ Game via parentGameId)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Lie un Game comme extension d'un autre Game (le "parent").
 *
 * Règles de validation (profondeur 1 — pas d'extension d'extension) :
 *   - le parent et l'extension doivent être deux Game distincts
 *   - le parent ne doit pas être lui-même une extension (parentGameId null)
 *   - l'extension ne doit pas avoir elle-même des extensions liées
 *
 * Si l'extension est déjà liée à un autre parent, la liaison bascule
 * vers le nouveau parent (pas d'erreur, comportement "déplacer").
 */
export async function linkExtensionToGame(
  parentId: string,
  extensionId: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (parentId === extensionId) {
    return { ok: false, reason: "Un jeu ne peut pas être sa propre extension." };
  }

  const [parent, extension] = await Promise.all([
    db.game.findUnique({
      where: { id: parentId },
      select: { id: true, parentGameId: true },
    }),
    db.game.findUnique({
      where: { id: extensionId },
      select: { id: true, _count: { select: { extensions: true } } },
    }),
  ]);

  if (!parent) return { ok: false, reason: "Jeu de base introuvable." };
  if (!extension) return { ok: false, reason: "Extension introuvable." };

  if (parent.parentGameId !== null) {
    return {
      ok: false,
      reason: "Le jeu de base est déjà une extension d'un autre jeu.",
    };
  }
  if (extension._count.extensions > 0) {
    return {
      ok: false,
      reason: "Ce jeu a déjà des extensions liées — il ne peut pas devenir lui-même une extension.",
    };
  }

  await db.game.update({
    where: { id: extensionId },
    data: { parentGameId: parentId },
  });
  return { ok: true };
}

/** Délie une extension de son jeu de base (parentGameId = null). */
export async function unlinkExtensionFromGame(
  extensionId: string,
): Promise<{ ok: true }> {
  await db.game.update({
    where: { id: extensionId },
    data: { parentGameId: null },
  });
  return { ok: true };
}

/**
 * Liste les jeux qui peuvent être ajoutés comme extension du `parentId`.
 * Critères : ≠ parent, pas un jeu qui a lui-même des extensions liées
 * (profondeur 1 oblige).
 *
 * Note : on ne filtre pas `parentGameId != parentId` côté SQL — en
 * Postgres `NULL != X` renvoie NULL (= false en WHERE), ce qui exclurait
 * tous les jeux non-liés. Les jeux déjà extension de ce même parent
 * apparaissent donc dans la liste — re-cliquer dessus est idempotent
 * (Prisma update vers la même valeur, pas d'erreur).
 */
export async function listGamesLinkableAsExtension(
  parentId: string,
): Promise<
  Array<{
    id: string;
    name: string;
    imageUrl: string | null;
    thumbnailUrl: string | null;
    wishlist: boolean;
  }>
> {
  return db.game.findMany({
    where: {
      id: { not: parentId },
      partedAt: null,
      // Pas un jeu qui a lui-même des extensions
      extensions: { none: {} },
    },
    select: { id: true, name: true, imageUrl: true, thumbnailUrl: true, wishlist: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Liste les jeux qui peuvent devenir le jeu de base de l'extension passée.
 * Critères : ≠ l'extension elle-même, et pas lui-même une extension.
 */
export async function listGamesLinkableAsParent(
  extensionId: string,
): Promise<
  Array<{
    id: string;
    name: string;
    imageUrl: string | null;
    thumbnailUrl: string | null;
    wishlist: boolean;
  }>
> {
  return db.game.findMany({
    where: {
      id: { not: extensionId },
      partedAt: null,
      parentGameId: null,
    },
    select: { id: true, name: true, imageUrl: true, thumbnailUrl: true, wishlist: true },
    orderBy: { name: "asc" },
  });
}

/**
 * Règle le sens de victoire d'un jeu (le plus gagne / le moins gagne /
 * coopératif). Porte sur le JEU parce que c'est une règle du jeu : on le
 * choisit une fois, il sert à toutes les parties suivantes.
 */
export async function setGameScoreDirection(
  id: string,
  direction: ScoreDirection,
): Promise<void> {
  await db.game.update({
    where: { id },
    data: { scoreDirection: direction },
  });
}


/**
 * Bascule le statut wishlist d'un jeu (inverse le flag actuel).
 * Retourne le nouveau statut. Idempotent côté caller : un second appel
 * remet dans l'état initial.
 *
 * Levé en erreur si le jeu n'existe pas.
 */
export async function toggleGameWishlist(
  id: string,
): Promise<{ wishlist: boolean }> {
  const game = await db.game.findUnique({
    where: { id },
    select: { wishlist: true },
  });
  if (!game) throw new Error("Jeu introuvable");

  const updated = await db.game.update({
    where: { id },
    data: { wishlist: !game.wishlist },
    select: { wishlist: true },
  });
  return { wishlist: updated.wishlist };
}

/**
 * « J'y ai déjà joué » sans date (ou retour en arrière). Refuse les jeux
 * en wishlist : on ne joue pas un jeu qu'on ne possède pas.
 */
export async function setGamePlayedBefore(
  id: string,
  playedBefore: boolean,
): Promise<void> {
  const game = await db.game.findUnique({
    where: { id },
    select: { wishlist: true },
  });
  if (!game) throw new Error("Jeu introuvable");
  if (game.wishlist && playedBefore) {
    throw new Error("Ce jeu est en wishlist");
  }
  await db.game.update({ where: { id }, data: { playedBefore } });
}

/** Bilan d'une opération en lot : ce qui a changé, ce qui a été laissé. */
export type BulkResult = { updated: number; skipped: number };

/**
 * « Déjà joué » / « Jamais joué » sur plusieurs jeux (sélection multiple).
 * Mêmes règles que setGamePlayedBefore : un jeu en wishlist ne peut pas
 * être marqué joué, il est laissé de côté et compté dans `skipped`.
 */
export async function setGamesPlayedBefore(
  ids: string[],
  playedBefore: boolean,
): Promise<BulkResult> {
  const { count } = await db.game.updateMany({
    where: playedBefore ? { id: { in: ids }, wishlist: false } : { id: { in: ids } },
    data: { playedBefore },
  });
  return { updated: count, skipped: ids.length - count };
}

/**
 * Ajoute (add) ou retire un tag sur plusieurs jeux. `updated` compte les
 * jeux qui ont vraiment changé : ceux qui l'avaient déjà (ou pas) sont
 * dans `skipped`. Lève une erreur si le tag n'existe plus.
 */
export async function setTagOnGames(
  ids: string[],
  typeId: string,
  add: boolean,
): Promise<BulkResult> {
  return db.$transaction(async (tx) => {
    const tagged = await tx.game.count({
      where: { id: { in: ids }, types: { some: { id: typeId } } },
    });
    const existing = await tx.game.count({ where: { id: { in: ids } } });
    const refs = ids.map((id) => ({ id }));
    await tx.gameType.update({
      where: { id: typeId },
      data: { games: add ? { connect: refs } : { disconnect: refs } },
    });
    const updated = add ? existing - tagged : tagged;
    return { updated, skipped: ids.length - updated };
  });
}

/**
 * Note perso posée sur plusieurs jeux d'un coup (null = effacer). Mêmes
 * règles que setPersonalRating : pas de ligne vide créée pour effacer.
 * En transaction : les notes existantes sont mises à jour, les autres
 * créées.
 */
export async function setGamesRating(
  ids: string[],
  rating: number | null,
  ownerId: string,
): Promise<BulkResult> {
  return db.$transaction(async (tx) => {
    const games = await tx.game.findMany({
      where: { id: { in: ids } },
      select: { id: true, personalNote: { select: { rating: true } } },
    });
    const changing = games.filter((g) => (g.personalNote?.rating ?? null) !== rating);
    const withNote = changing.filter((g) => g.personalNote).map((g) => g.id);
    const withoutNote = changing.filter((g) => !g.personalNote).map((g) => g.id);

    await tx.personalGameNote.updateMany({
      where: { gameId: { in: withNote } },
      data: { rating },
    });
    if (rating != null && withoutNote.length > 0) {
      await tx.personalGameNote.createMany({
        data: withoutNote.map((gameId) => ({ gameId, userId: ownerId, rating })),
      });
    }
    return { updated: changing.length, skipped: ids.length - changing.length };
  });
}

/**
 * Supprime plusieurs jeux, avec les règles de deleteGame : un jeu présent
 * dans une soirée (à venir ou passée) est gardé et compté dans `skipped`.
 */
export async function deleteGames(ids: string[]): Promise<BulkResult> {
  let updated = 0;
  for (const id of ids) {
    const result = await deleteGame(id);
    if (result.ok) updated++;
  }
  return { updated, skipped: ids.length - updated };
}

/** Les rangements utilisés, avec leur nombre de jeux, par ordre alphabétique. */
export async function listStorageLocations(): Promise<StorageLocation[]> {
  const rows = await db.game.groupBy({
    by: ["storageLocation"],
    where: { storageLocation: { not: null }, partedAt: null },
    _count: true,
  });
  return sortStorageLocations(
    rows.flatMap((r) =>
      r.storageLocation ? [{ name: r.storageLocation, count: r._count }] : [],
    ),
  );
}

/**
 * Déplace tous les jeux rangés à `from` vers `to` : un renommage, ou une
 * fusion si `to` est déjà un rangement (cf. lib/storage-locations.ts).
 */
export async function renameStorageLocation(
  from: string,
  to: string,
): Promise<number> {
  const { count } = await db.game.updateMany({
    where: { storageLocation: from },
    data: { storageLocation: to },
  });
  return count;
}

/**
 * Range plusieurs jeux au même endroit (« étagère salon »), ou vide leur
 * rangement (null).
 */
export async function setGamesStorage(
  ids: string[],
  storageLocation: string | null,
): Promise<BulkResult> {
  const { count } = await db.game.updateMany({
    where: { id: { in: ids } },
    data: { storageLocation },
  });
  return { updated: count, skipped: ids.length - count };
}

/**
 * Passe plusieurs jeux en wishlist ou en collection. Ceux qui y sont déjà
 * ne bougent pas ; un jeu prêté reste en collection (il est chez un ami,
 * pas sur une liste d'envies).
 */
export async function setGamesWishlist(
  ids: string[],
  wishlist: boolean,
): Promise<BulkResult> {
  const { count } = await db.game.updateMany({
    where: {
      id: { in: ids },
      wishlist: !wishlist,
      ...(wishlist ? { loans: { none: { returnedAt: null } } } : {}),
    },
    data: { wishlist },
  });
  return { updated: count, skipped: ids.length - count };
}

/**
 * Supprime un jeu si possible.
 * Règles :
 *  - refus si le jeu est proposé dans une soirée à venir → message actionnable
 *  - refus si le jeu apparaît dans une soirée passée → préserve l'historique
 *  - sinon, suppression (cascade sur PersonalGameNote via le schéma)
 */
export async function deleteGame(
  id: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const now = new Date();

  const upcomingCount = await db.nightGame.count({
    where: { gameId: id, night: { date: { gte: now } } },
  });
  if (upcomingCount > 0) {
    return {
      ok: false,
      reason: `Ce jeu est proposé dans ${upcomingCount} soirée${
        upcomingCount > 1 ? "s" : ""
      } à venir. Retire-le de ces soirées avant de le supprimer.`,
    };
  }

  const pastCount = await db.nightGame.count({
    where: { gameId: id, night: { date: { lt: now } } },
  });
  if (pastCount > 0) {
    return {
      ok: false,
      reason: `Ce jeu apparaît dans ${pastCount} soirée${
        pastCount > 1 ? "s" : ""
      } passée${pastCount > 1 ? "s" : ""}. Pour préserver l'historique, il ne peut pas être supprimé.`,
    };
  }

  // Relevés avant : la suppression du jeu emporte leurs fiches en base.
  const rulebookFiles = await listRulebookFiles([id]);
  await db.game.delete({ where: { id } });
  await removeRulebookFiles(rulebookFiles);
  return { ok: true };
}

/** Convertit un jeu issu de la DB en valeurs pour pré-remplir GameForm. */
export function gameToFormValues(game: GameWithNote): GameFormValues {
  return {
    name: game.name,
    description: game.description ?? "",
    rules: game.rules ?? "",
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    durationMin: game.durationMin,
    durationMax: game.durationMax,
    complexity: game.complexity,
    minAge: game.minAge,
    setupMinutes: game.setupMinutes,
    explainMinutes: game.explainMinutes,
    storageLocation: game.storageLocation ?? '',
    publisher: game.publisher ?? "",
    designer: game.designer ?? "",
    wishlist: game.wishlist,
    typeIds: game.types.map((t) => t.id),
    imageUrl: game.imageUrl ?? "",
    rating: game.personalNote?.rating ?? null,
    comment: game.personalNote?.comment ?? "",
    // Centimes (DB) → euros (formulaire).
    price:
      game.personalNote?.priceCents == null
        ? null
        : game.personalNote.priceCents / 100,
  };
}

// ─── Fiche jeu côté INVITÉ ──────────────────────────────────────────────

/**
 * Jeu tel qu'un invité peut le voir. Type volontairement SANS
 * `personalNote` : toute tentative de lire une note, un commentaire ou un
 * prix d'achat depuis une vue invité devient une erreur de compilation,
 * pas une relecture à faire.
 */
export type GuestGame = {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  durationMin: number | null;
  durationMax: number | null;
  complexity: number | null;
  /** Nombres de joueurs idéaux selon BGG (donnée publique). */
  bestPlayers: number[];
  /** Note moyenne BGG sur 10 (donnée publique). */
  bggRating: number | null;
  minAge: number | null;
  setupMinutes: number | null;
  explainMinutes: number | null;
  description: string | null;
  rules: string | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  publisher: string | null;
  designer: string | null;
  bggId: number | null;
  types: Array<{ id: string; name: string; category: GameTypeCategory; emoji: string | null }>;
  parentGame: { id: string; name: string } | null;
  /** Extensions POSSÉDÉES uniquement (une wishlist ne regarde personne). */
  extensions: Array<{ id: string; name: string }>;
  /** Code de partage de l'aide, s'il en existe une. */
  aidShareCode: string | null;
  /** Un guide des règles existe (consultable via la soirée). */
  hasRulesGuide: boolean;
};

/**
 * Les champs qu'un visiteur sans compte voit d'un jeu (GuestGame). Liste
 * blanche : personalNote, storageLocation, wishlist et les parties n'y
 * sont pas, et ne peuvent donc pas fuiter.
 */
const GUEST_GAME_SELECT = {
    id: true,
    name: true,
    minPlayers: true,
    maxPlayers: true,
    durationMin: true,
    durationMax: true,
    complexity: true,
    bestPlayers: true,
    bggRating: true,
    minAge: true,
    setupMinutes: true,
    explainMinutes: true,
    description: true,
    rules: true,
    imageUrl: true,
    thumbnailUrl: true,
    publisher: true,
    designer: true,
    bggId: true,
    types: true,
    parentGame: { select: { id: true, name: true } },
    extensions: {
      where: { wishlist: false },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    },
    playerAid: { select: { shareCode: true } },
    rulesGuide: { select: { id: true } },
  } satisfies Prisma.GameSelect;

/**
 * Fiche d'un jeu pour un invité, autorisée par le shareCode de la soirée.
 *
 * L'appartenance est dans le `where`, pas dans un filtre applicatif : un
 * jeu qui n'est pas proposé à cette soirée renvoie null. Impossible
 * d'énumérer la collection avec un shareCode valide.
 *
 * `select` explicite (jamais `include`) : les champs absents de cette
 * liste blanche ne peuvent pas fuiter. Sont délibérément exclus —
 * personalNote (note, commentaire, priceCents), storageLocation (où est
 * rangée la boîte chez l'owner), wishlist, et toute donnée de parties.
 */
export async function getGameForGuest(
  shareCode: string,
  gameId: string,
): Promise<GuestGame | null> {
  const row = await db.game.findFirst({
    where: {
      id: gameId,
      nightGames: { some: { night: { shareCode } } },
    },
    select: GUEST_GAME_SELECT,
  });
  if (!row) return null;

  const { playerAid, rulesGuide, ...game } = row;
  return {
    ...game,
    aidShareCode: playerAid?.shareCode ?? null,
    hasRulesGuide: rulesGuide !== null,
  };
}

/**
 * Fiche d'un jeu pour un ami à qui l'on a partagé la ludothèque
 * (/l/[shareCode]). Autorisée par User.libraryShareCode : un lien coupé ou
 * régénéré ne donne plus rien. Seuls les jeux de la collection (ni la
 * wishlist, ni les jeux partis) sont visibles.
 */
export async function getGameForLibraryShare(
  shareCode: string,
  gameId: string,
): Promise<GuestGame | null> {
  const owner = await db.user.findUnique({
    where: { libraryShareCode: shareCode },
    select: { id: true },
  });
  if (!owner) return null;
  const row = await db.game.findFirst({
    where: { id: gameId, wishlist: false, partedAt: null },
    select: GUEST_GAME_SELECT,
  });
  if (!row) return null;
  const { playerAid, rulesGuide, ...game } = row;
  return {
    ...game,
    aidShareCode: playerAid?.shareCode ?? null,
    hasRulesGuide: rulesGuide !== null,
  };
}

/** Longueur maximale des règles maison (cf. lib/validation/game.ts). */
const RULES_MAX = 20000;

/**
 * Ajoute un paragraphe à la fin des règles maison d'un jeu. Sert à garder
 * une réponse du bot de règles.
 */
export async function appendHouseRule(
  gameId: string,
  text: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const game = await db.game.findUnique({
    where: { id: gameId },
    select: { rules: true },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };
  const rules = game.rules?.trim() ? `${game.rules.trim()}\n\n${text}` : text;
  if (rules.length > RULES_MAX) {
    return { ok: false, error: "Les règles maison sont pleines : fais un peu de place d'abord." };
  }
  await db.game.update({ where: { id: gameId }, data: { rules } });
  return { ok: true };
}
