// Accès serveur aux soirées. Seul module autorisé à toucher Prisma pour Night.

import "server-only";
import { RECAP_REMINDER_DAYS, shouldRemindRecap } from "@/lib/night-recap";
import { syncNightGamePlayers } from "@/server/night-people";
import type { NightRecapInput } from "@/lib/validation/night-recap";
import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { PlayContext } from "@prisma/client";
import { db } from "@/lib/db";
import { isNightOver, NIGHT_DURATION_MS } from "@/lib/night-window";
import {
  normalizeNightForDb,
  type NightFormValues,
} from "@/lib/validation/night";

/** Jeux montrés en miniature sur le billet d'une soirée. */
const TICKET_GAMES = 4;

const NIGHT_SUMMARY_INCLUDE = {
  _count: { select: { nightGames: true } },
  // Le prénom sert aux personnages du billet (qui a dit oui).
  participants: { select: { rsvp: true, name: true } },
  nightGames: {
    orderBy: { createdAt: "asc" },
    take: TICKET_GAMES,
    select: {
      id: true,
      game: {
        select: { id: true, name: true, imageUrl: true, thumbnailUrl: true },
      },
    },
  },
} satisfies Prisma.NightInclude;

export type NightSummary = Prisma.NightGetPayload<{
  include: typeof NIGHT_SUMMARY_INCLUDE;
}>;

/** Lookup léger par shareCode (côté invité). */
export async function getNightByShareCode(shareCode: string) {
  return db.night.findUnique({
    where: { shareCode },
  });
}

export type NightWithDetails = Prisma.NightGetPayload<{
  include: {
    owner: { select: { name: true } };
    participants: true;
    nightGames: {
      include: {
        game: {
          select: {
            id: true;
            name: true;
            imageUrl: true;
            thumbnailUrl: true;
            minPlayers: true;
            maxPlayers: true;
            durationMin: true;
            durationMax: true;
            complexity: true;
            minAge: true;
            description: true;
            designer: true;
            publisher: true;
            types: true;
            parentGame: { select: { id: true; name: true } };
            extensions: {
              select: { id: true; name: true };
            };
          };
        };
        votes: { select: { participantId: true } };
        knownBy: {
          select: { participant: { select: { id: true; name: true } } };
          orderBy: { createdAt: "asc" };
        };
        proposedByParticipant: { select: { id: true; name: true } };
        winnerParticipant: { select: { id: true; name: true } };
        playerScores: {
          include: {
            participant: { select: { id: true; name: true } };
          };
        };
      };
    };
  };
}>;

const DETAILS_INCLUDE = {
  // Le prénom de l'organisateur seulement : « Thibault t'invite » sur
  // l'accueil invité. Jamais l'email ni le reste du compte.
  owner: { select: { name: true } },
  participants: { orderBy: { joinedAt: "asc" } },
  nightGames: {
    include: {
      // `select` et PAS `include` : ces cards sont des Client Components
      // (ProposedGameCard côté invité), et les props d'un Client Component
      // partent sérialisées dans le payload RSC envoyé au navigateur. Un
      // `include` embarquait donc TOUS les scalaires de Game — dont
      // storageLocation, l'endroit où la boîte est rangée dans la maison,
      // lisible par n'importe quel invité qui ouvre le source.
      //
      // La liste blanche est ici, dans la requête : ce qui n'est pas
      // demandé ne peut pas fuir. Ajouter un champ à Game ne le remonte
      // plus automatiquement — il faut l'écrire ici, en le voulant.
      //
      // Inclut parentGame pour pouvoir afficher "Extension de X" sur les
      // cards de jeux proposés (côté owner et côté invité).
      game: {
        select: {
          id: true,
          name: true,
          imageUrl: true,
          thumbnailUrl: true,
          minPlayers: true,
          maxPlayers: true,
          durationMin: true,
          durationMax: true,
          complexity: true,
          minAge: true,
          description: true,
          designer: true,
          publisher: true,
          types: true,
          parentGame: { select: { id: true, name: true } },
          // Extensions du jeu : les extensions ne sont pas proposables en
          // soirée (cf. listGamesNotInNight), on les signale à la place
          // sur la fiche du jeu de base ("Avec l'extension X ?").
          extensions: { select: { id: true, name: true } },
        },
      },
      votes: { select: { participantId: true } },
      // « Qui connaît déjà ? » : les invités qui connaissent les règles,
      // dans l'ordre où ils l'ont dit.
      knownBy: {
        select: { participant: { select: { id: true, name: true } } },
        orderBy: { createdAt: "asc" },
      },
      // Inclut le participant qui a proposé ce jeu (si proposé par un
      // invité, sinon null = proposé par l'owner). Affiché en
      // "Proposé par [prénom]" sur les cards côté owner et invité.
      proposedByParticipant: { select: { id: true, name: true } },
      // Inclut le gagnant de la partie (si saisi via "Noter la partie").
      // null = coop ou pas saisi. Affiché en "🏆 [prénom]" sur les cards.
      winnerParticipant: { select: { id: true, name: true } },
      // Scores chiffrés par joueur (NightGamePlayerScore). Une ligne
      // par participant ayant un score saisi pour cette partie.
      playerScores: {
        include: {
          participant: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  },
} satisfies Prisma.NightInclude;

/**
 * Un jeu tel qu'il apparaît sur une card de soirée.
 *
 * Dérivé de la requête, jamais réécrit à la main : c'est ce qui garantit
 * que le type d'une prop de Client Component ne peut pas être plus large
 * que ce qu'on a réellement demandé en base. Un composant qui déclarerait
 * `Game` complet redeviendrait une passoire sans que rien ne le signale.
 */
export type NightGameCard = NightWithDetails["nightGames"][number]["game"];

/** Vue détaillée d'une soirée pour un invité : participants + jeux proposés. */
export async function getNightForGuest(
  shareCode: string,
): Promise<NightWithDetails | null> {
  return db.night.findUnique({
    where: { shareCode },
    include: DETAILS_INCLUDE,
  });
}

/**
 * Empreinte légère de l'état mutable d'une soirée, pour le polling live.
 *
 * Le client (LivePoller) compare cette valeur entre deux interrogations et
 * ne déclenche un refresh complet (coûteux) que si elle a changé. Calculée
 * par agrégats (counts + max timestamps) : aucune hydratation de ligne,
 * aucun join — bien moins cher que getNightForGuest + rendu RSC.
 *
 * Capture : changements de la soirée (recap/titre via updatedAt), des
 * participants (RSVP/contributions via updatedAt, inscriptions via count),
 * des jeux proposés (count + max createdAt), des votes (count + max
 * createdAt), des réponses au sondage de date (count + max updatedAt) et
 * des « je connais les règles » (count + max createdAt). Retourne null si la soirée n'existe pas.
 */
export async function getNightRevision(
  shareCode: string,
): Promise<string | null> {
  const night = await db.night.findUnique({
    where: { shareCode },
    select: { id: true, updatedAt: true },
  });
  if (!night) return null;

  const [participants, nightGames, votes, dateVotes, known] = await Promise.all([
    db.participant.aggregate({
      where: { nightId: night.id },
      _count: { _all: true },
      _max: { updatedAt: true },
    }),
    db.nightGame.aggregate({
      where: { nightId: night.id },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    db.vote.aggregate({
      where: { nightGame: { nightId: night.id } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    db.nightDateVote.aggregate({
      where: { option: { nightId: night.id } },
      _count: { _all: true },
      _max: { updatedAt: true },
    }),
    db.nightGameKnown.aggregate({
      where: { nightGame: { nightId: night.id } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
  ]);

  const ts = (d: Date | null | undefined) => (d ? d.getTime() : 0);
  return [
    ts(night.updatedAt),
    `${participants._count._all}:${ts(participants._max.updatedAt)}`,
    `${nightGames._count._all}:${ts(nightGames._max.createdAt)}`,
    `${votes._count._all}:${ts(votes._max.createdAt)}`,
    `${dateVotes._count._all}:${ts(dateVotes._max.updatedAt)}`,
    `${known._count._all}:${ts(known._max.createdAt)}`,
  ].join("|");
}

/**
 * Incrémente le compteur d'ouvertures du lien partageable. Best-effort :
 * silent fail si la soirée n'existe pas.
 *
 * Appelé par le route handler POST /n/[shareCode]/track, lui-même
 * déclenché UNE fois au montage par <ViewTracker> côté client. On ne
 * l'appelle PLUS pendant le rendu de la page : le router.refresh() du
 * LivePoller (toutes les 8 s) ré-exécutait le Server Component et
 * ré-incrémentait le compteur à chaque cycle, le rendant inexploitable.
 *
 * Le poller fait un refresh RSC qui ne remonte pas <ViewTracker> : une
 * ouverture = un chargement réel de page (inclut les visites du owner).
 */
export async function trackNightView(shareCode: string): Promise<void> {
  try {
    await db.night.update({
      where: { shareCode },
      data: { linkOpenedCount: { increment: 1 } },
      select: { id: true },
    });
  } catch {
    // Silent : ne doit jamais casser le rendu de la page invité.
  }
}

/** Vue détaillée d'une soirée pour le propriétaire (lookup par id). */
export async function getNightForOwner(
  id: string,
): Promise<NightWithDetails | null> {
  return db.night.findUnique({
    where: { id },
    include: DETAILS_INCLUDE,
  });
}

/**
 * Liste les jeux de la bibliothèque qui ne sont PAS encore proposés dans la
 * soirée. Exclut aussi les jeux partis.
 */
export async function listGamesNotInNight(nightId: string) {
  return db.game.findMany({
    where: {
      nightGames: { none: { nightId } },
      partedAt: null,
      // On ne propose que des jeux de base : une extension ne se joue pas
      // seule. Les extensions possédées sont signalées sur la fiche du jeu
      // de base dans la soirée (cf. DETAILS_INCLUDE → extensions).
      parentGameId: null,
    },
    orderBy: { name: "asc" },
    // `select`, pour la même raison que DETAILS_INCLUDE : cette liste part
    // en prop d'un Client Component (GuestProposeGameDialog). Elle porte
    // TOUTE la bibliothèque, donc l'`include` d'avant envoyait à chaque
    // invité le lieu de rangement de chaque boîte de la maison — plus la
    // description complète de chaque jeu, rechargée à
    // chaque tick du poller.
    //
    // Pas de `description` ici : le dialogue de proposition ne l'affiche
    // pas. C'est de très loin le plus gros du payload.
    select: {
      id: true,
      name: true,
      imageUrl: true,
      thumbnailUrl: true,
      minPlayers: true,
      maxPlayers: true,
      durationMin: true,
      durationMax: true,
      designer: true,
      publisher: true,
      types: true,
      parentGame: { select: { id: true, name: true } },
    },
  });
}

/** Un jeu proposable — même règle que NightGameCard : dérivé, pas réécrit. */
export type AvailableGame = Awaited<
  ReturnType<typeof listGamesNotInNight>
>[number];

/**
 * Propose un jeu pour une soirée. Throw si le jeu est déjà proposé.
 * À appeler depuis une Server Action qui a déjà vérifié l'ownership.
 */
export async function addGameToNight(
  nightId: string,
  gameId: string,
): Promise<{ id: string }> {
  return db.nightGame.create({
    data: { nightId, gameId },
    select: { id: true },
  });
}

/**
 * Propose plusieurs jeux d'un coup (sélection multiple de la ludothèque).
 * Seuls les jeux possédés et pas prêtés : on ne sort pas un jeu qu'on n'a
 * pas sous la main. Ceux déjà proposés sont ignorés (skipDuplicates sur
 * l'unique nightId + gameId).
 */
export async function addGamesToNight(
  nightId: string,
  gameIds: string[],
): Promise<{ updated: number; skipped: number }> {
  const playable = await db.game.findMany({
    where: {
      id: { in: gameIds },
      partedAt: null,
      loans: { none: { returnedAt: null } },
    },
    select: { id: true },
  });
  const { count } = await db.nightGame.createMany({
    data: playable.map((g) => ({ nightId, gameId: g.id })),
    skipDuplicates: true,
  });
  return { updated: count, skipped: gameIds.length - count };
}

/** Retire un jeu proposé d'une soirée (cascade sur les votes). */
export async function removeGameFromNight(nightGameId: string): Promise<void> {
  const ng = await db.nightGame.findUnique({
    where: { id: nightGameId },
    select: { gameId: true, nightId: true },
  });
  if (!ng) return;
  // Retirer un jeu de la soirée retire aussi sa partie de soirée du
  // journal (si elle avait été marquée jouée), en transaction : pas de
  // Play orphelin pointant vers une soirée qui ne liste plus le jeu.
  await db.$transaction(async (tx) => {
    await tx.play.deleteMany({
      where: { nightId: ng.nightId, gameId: ng.gameId },
    });
    await tx.nightGame.delete({ where: { id: nightGameId } });
  });
}

/**
 * Propose un jeu pour une soirée AU NOM D'UN INVITÉ. Crée le NightGame
 * avec proposedByParticipantId = participantId.
 *
 * Contraintes (l'appelant doit déjà avoir vérifié la session invitée) :
 *   - L'invité ne doit pas avoir déjà proposé un jeu dans cette soirée
 *   - Le jeu ne doit pas déjà être proposé (unique nightId+gameId)
 *
 * Throw une Error sémantique en cas de violation, à catcher par la
 * server action pour renvoyer un message utile.
 */
export async function addGameToNightByGuest(
  nightId: string,
  gameId: string,
  participantId: string,
): Promise<{ id: string }> {
  const existingFromThisGuest = await db.nightGame.count({
    where: { nightId, proposedByParticipantId: participantId },
  });
  if (existingFromThisGuest > 0) {
    throw new Error(
      "Tu as déjà proposé un jeu pour cette soirée. Retire-le d'abord pour en proposer un autre.",
    );
  }
  const alreadyProposed = await db.nightGame.count({
    where: { nightId, gameId },
  });
  if (alreadyProposed > 0) {
    throw new Error("Ce jeu est déjà proposé pour cette soirée.");
  }
  return db.nightGame.create({
    data: { nightId, gameId, proposedByParticipantId: participantId },
    select: { id: true },
  });
}

/**
 * Retire le jeu qu'un invité a proposé. Vérifie que le NightGame existe
 * ET qu'il a bien été proposé par CE participant (un invité ne peut pas
 * retirer le jeu d'un autre, ni un jeu mis par l'owner).
 *
 * Cascade sur les votes — si d'autres invités avaient déjà voté pour ce
 * jeu, leurs votes disparaissent avec lui.
 */
export async function removeGuestProposedGame(
  nightGameId: string,
  participantId: string,
): Promise<void> {
  const ng = await db.nightGame.findUnique({
    where: { id: nightGameId },
    select: { proposedByParticipantId: true },
  });
  if (!ng) {
    throw new Error("Jeu introuvable.");
  }
  if (ng.proposedByParticipantId !== participantId) {
    throw new Error("Tu ne peux retirer que les jeux que tu as proposés.");
  }

  // Vote.nightGame est en onDelete: Cascade — supprimer le NightGame efface
  // les votes de TOUT LE MONDE, définitivement et sans un mot. Or l'app
  // force ce chemin : pour proposer un autre jeu, il faut d'abord retirer
  // le sien. Quatre personnes pouvaient perdre leur vote parce qu'un
  // cinquième a changé d'avis.
  //
  // On ne compte pas le vote du proposant lui-même : il a le droit de
  // retirer son jeu tant qu'il est seul dessus.
  const othersVotes = await db.vote.count({
    where: { nightGameId, participantId: { not: participantId } },
  });
  if (othersVotes > 0) {
    throw new Error(
      othersVotes === 1
        ? "Impossible de retirer : quelqu'un a déjà voté pour ce jeu. Demande à l'organisateur."
        : `Impossible de retirer : ${othersVotes} personnes ont déjà voté pour ce jeu. Demande à l'organisateur.`,
    );
  }

  await db.nightGame.delete({ where: { id: nightGameId } });
}

/**
 * Vrai si ce participant a déjà proposé un jeu dans cette soirée. Sert à
 * désactiver le CTA "Proposer un jeu" côté UI (info dérivable du
 * NightWithDetails déjà chargé, mais centralisée ici par lisibilité).
 */
export async function hasGuestAlreadyProposed(
  nightId: string,
  participantId: string,
): Promise<boolean> {
  const count = await db.nightGame.count({
    where: { nightId, proposedByParticipantId: participantId },
  });
  return count > 0;
}

/** Met à jour le recap (notes post-soirée) d'une Night. */
export async function setNightRecap(
  nightId: string,
  recap: string | null,
  client: Prisma.TransactionClient = db,
): Promise<void> {
  await client.night.update({
    where: { id: nightId },
    data: { recap },
  });
}

/**
 * Bascule le flag "wasPlayed" sur un NightGame (a posteriori, après la
 * soirée) ET couple le journal Play en conséquence, dans une transaction :
 *   - played=true  → crée un Play (context SOIREE, daté du jour de la
 *     soirée, rattaché à nightId) s'il n'existe pas déjà.
 *   - played=false → supprime le Play de soirée pour ce jeu.
 *
 * C'est le seul endroit où wasPlayed devient true, donc le seul point de
 * couplage : le journal reste la source de vérité des stats sans jamais
 * diverger de wasPlayed. À appeler depuis une Server Action qui a déjà
 * vérifié l'ownership.
 */
export async function setNightGamePlayed(
  nightGameId: string,
  played: boolean,
): Promise<void> {
  const ng = await db.nightGame.findUnique({
    where: { id: nightGameId },
    select: { gameId: true, nightId: true, night: { select: { date: true } } },
  });
  if (!ng) return;

  await db.$transaction(async (tx) => {
    await tx.nightGame.update({
      where: { id: nightGameId },
      data: { wasPlayed: played },
    });

    if (played) {
      // Idempotent : pas de contrainte unique (nightId, gameId) sur Play,
      // donc on garde-fou manuellement pour ne pas doubler la partie.
      const existing = await tx.play.findFirst({
        where: { nightId: ng.nightId, gameId: ng.gameId },
        select: { id: true },
      });
      if (!existing) {
        await tx.play.create({
          data: {
            gameId: ng.gameId,
            nightId: ng.nightId,
            playedAt: ng.night.date,
            context: PlayContext.SOIREE,
          },
        });
      }
    } else {
      await tx.play.deleteMany({
        where: { nightId: ng.nightId, gameId: ng.gameId },
      });
    }
  });
}

/**
 * Enregistre ou met à jour le score d'une partie pour un NightGame déjà
 * marqué comme joué (wasPlayed=true). Tous les champs sont optionnels —
 * l'owner peut saisir progressivement (juste le gagnant, ou juste une
 * note, etc.).
 *
 * playerScores : tableau des scores chiffrés par participant. Stratégie
 * delete-all + create-all en transaction : on remplace intégralement
 * l'état précédent, simple et idempotent. Si l'utilisateur efface un
 * score d'un participant, il disparaît de la table.
 *
 * Sécurité : on n'enforce PAS wasPlayed=true ici (autorise la pré-saisie
 * d'une note pendant la partie si l'owner veut). C'est la Server Action
 * qui décide d'imposer la cohérence si besoin.
 *
 * Sécurité bis : winnerParticipantId et chaque playerScore.participantId
 * doivent appartenir à la même soirée que le NightGame. Vérifié par la
 * Server Action.
 */
export async function setNightGameScore(
  nightGameId: string,
  input: {
    winnerParticipantId: string | null;
    rating: number | null;
    playNote: string | null;
    playerScores: Array<{ participantId: string; score: number }>;
  },
): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.nightGame.update({
      where: { id: nightGameId },
      data: {
        winnerParticipantId: input.winnerParticipantId,
        rating: input.rating,
        playNote: input.playNote,
      },
    });
    // Delete-all + create-all : remplacement atomique de l'ensemble des
    // scores. createMany ne supporte pas upsert nativement avec Prisma,
    // cette approche reste la plus simple.
    await tx.nightGamePlayerScore.deleteMany({ where: { nightGameId } });
    if (input.playerScores.length > 0) {
      await tx.nightGamePlayerScore.createMany({
        data: input.playerScores.map((p) => ({
          nightGameId,
          participantId: p.participantId,
          score: p.score,
        })),
      });
    }
  });
}

/** Génère un shareCode court (8 chars base64url) garanti unique. */
async function generateShareCode(client: Prisma.TransactionClient = db): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const candidate = randomBytes(6).toString("base64url");
    const exists = await client.night.findUnique({
      where: { shareCode: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  throw new Error("Impossible de générer un shareCode unique");
}

/** Crée une nouvelle soirée. À appeler depuis une Server Action (auth + validation déjà faites). */
export async function createNight(
  input: NightFormValues,
  ownerId: string,
  client: Prisma.TransactionClient = db,
): Promise<{ id: string }> {
  const data = normalizeNightForDb(input);
  const shareCode = await generateShareCode(client);

  const created = await client.night.create({
    data: {
      ownerId,
      shareCode,
      title: data.title,
      date: data.date,
      datePending: data.datePending,
      location: data.location,
      description: data.description,
      dateOptions: { create: data.dateOptions.map((date) => ({ date })) },
    },
    select: { id: true },
  });
  return created;
}

/** Met à jour une soirée existante (sans toucher au shareCode). */
export async function updateNight(
  id: string,
  input: NightFormValues,
): Promise<{ id: string }> {
  const data = normalizeNightForDb(input);
  await db.$transaction([
    db.night.update({
      where: { id },
      data: {
        title: data.title,
        date: data.date,
        datePending: data.datePending,
        location: data.location,
        description: data.description,
      },
    }),
    // Les dates gardées conservent leurs réponses ; seules celles qu'on
    // retire perdent les leurs.
    db.nightDateOption.deleteMany({
      where: { nightId: id, date: { notIn: data.dateOptions } },
    }),
    db.nightDateOption.createMany({
      data: data.dateOptions.map((date) => ({ nightId: id, date })),
      skipDuplicates: true,
    }),
  ]);
  return { id };
}

/** Supprime une soirée (cascade sur participants, nightGames, votes). */
export async function deleteNight(id: string): Promise<void> {
  await db.night.delete({ where: { id } });
}

/**
 * Clone une soirée existante avec une nouvelle date.
 *
 * Ce qui EST cloné : titre, lieu, description, owner, jeux proposés
 * (NightGame sans wasPlayed ni votes).
 *
 * Ce qui n'est PAS cloné : participants, votes, alternativeDate, recap,
 * wasPlayed (tout ce qui est "vécu" de la soirée passée reste avec elle).
 *
 * Nouveau shareCode généré pour que les invités de l'ancienne ne soient
 * pas réutilisés silencieusement.
 */
export async function cloneNight(
  sourceId: string,
  newDate: Date,
  ownerId: string,
): Promise<{ id: string }> {
  const source = await db.night.findUnique({
    where: { id: sourceId },
    include: { nightGames: { select: { gameId: true } } },
  });
  if (!source) throw new Error("Soirée source introuvable");

  const shareCode = await generateShareCode();

  // Création atomique de la soirée + de ses NightGame en transaction.
  const created = await db.$transaction(async (tx) => {
    const night = await tx.night.create({
      data: {
        ownerId,
        shareCode,
        title: source.title,
        date: newDate,
        location: source.location,
        description: source.description,
      },
      select: { id: true },
    });

    if (source.nightGames.length > 0) {
      await tx.nightGame.createMany({
        data: source.nightGames.map((ng) => ({
          nightId: night.id,
          gameId: ng.gameId,
        })),
      });
    }

    return night;
  });

  return created;
}

/** Convertit une Night issue de la DB en valeurs pour pré-remplir NightForm.
 *  Les dates sortent en ISO 8601 — le client les convertira en local. Les
 *  dates d'un sondage en cours sont dans `optionDates`. */
export function nightToFormValues(
  night: {
    title: string;
    date: Date;
    location: string | null;
    description: string | null;
  },
  optionDates: Date[],
): NightFormValues {
  const dates = optionDates.length > 0 ? optionDates : [night.date];
  return {
    title: night.title,
    dates: dates.map((d) => ({ value: d.toISOString() })),
    location: night.location ?? "",
    description: night.description ?? "",
  };
}

export async function listNights(): Promise<NightSummary[]> {
  return db.night.findMany({
    orderBy: { date: "asc" },
    include: NIGHT_SUMMARY_INCLUDE,
  });
}

/**
 * Sépare les soirées en deux groupes : en cours ou à venir, et terminées,
 * avec les terminées triées plus récent → plus ancien.
 *
 * La bascule se fait à la FIN de la soirée (cf. night-window), pas à son
 * début : sinon la soirée du soir même part dans « Passées » à 20h01,
 * alors que c'est précisément celle qu'on veut ouvrir.
 */
export function splitNightsByStatus(nights: NightSummary[], now = new Date()) {
  const upcoming: NightSummary[] = [];
  const past: NightSummary[] = [];

  for (const night of nights) {
    if (isNightOver(night.date, now)) {
      past.push(night);
    } else {
      upcoming.push(night);
    }
  }

  // upcoming déjà trié asc par la query ; on retourne past inversé.
  return { upcoming, past: past.reverse() };
}

/**
 * Enregistre le bilan d'une soirée en une fois (écran « Bilan de la
 * soirée ») : jeux joués ou non, gagnant de chacun, jeux joués qui
 * n'avaient pas été proposés. Puis marque le bilan comme fait.
 *
 * Tout passe par setNightGamePlayed : le journal des parties (Play) reste
 * couplé à wasPlayed. Les scores chiffrés déjà saisis ne sont pas touchés ;
 * seul le gagnant est écrit.
 *
 * Vérifie que chaque jeu et chaque gagnant appartiennent à cette soirée,
 * et que les jeux ajoutés sont dans la collection. Renvoie une erreur
 * lisible sinon, sans rien écrire.
 */
export async function closeNightRecap(
  nightId: string,
  input: NightRecapInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const night = await db.night.findUnique({
    where: { id: nightId },
    select: {
      nightGames: { select: { id: true, gameId: true } },
      participants: { select: { id: true } },
    },
  });
  if (!night) return { ok: false, error: "Soirée introuvable." };

  const nightGameIds = new Set(night.nightGames.map((ng) => ng.id));
  const participantIds = new Set(night.participants.map((p) => p.id));
  const winners = [...input.games, ...input.extraGames]
    .flatMap((g) => [g.winnerParticipantId, ...g.playerParticipantIds])
    .filter((id): id is string => id != null);
  if (input.games.some((g) => !nightGameIds.has(g.nightGameId))) {
    return { ok: false, error: "Un jeu n'appartient pas à cette soirée." };
  }
  if (winners.some((id) => !participantIds.has(id))) {
    return { ok: false, error: "Un joueur n'est pas invité à cette soirée." };
  }
  const extraIds = [...new Set(input.extraGames.map((g) => g.gameId))];
  if (extraIds.length > 0) {
    const owned = await db.game.count({
      where: { id: { in: extraIds }, partedAt: null },
    });
    if (owned !== extraIds.length) {
      return { ok: false, error: "Un jeu ajouté n'est pas dans la collection." };
    }
  }

  for (const g of input.games) {
    await setNightGamePlayed(g.nightGameId, g.played);
    await db.nightGame.update({
      where: { id: g.nightGameId },
      data: { winnerParticipantId: g.played ? g.winnerParticipantId : null },
    });
    // Qui a joué, vers le journal : parties et victoires des amis.
    if (g.played) await syncNightGamePlayers(g.nightGameId, g.playerParticipantIds);
  }

  const byGame = new Map(night.nightGames.map((ng) => [ng.gameId, ng.id]));
  for (const g of input.extraGames) {
    const nightGameId =
      byGame.get(g.gameId) ?? (await addGameToNight(nightId, g.gameId)).id;
    byGame.set(g.gameId, nightGameId);
    await setNightGamePlayed(nightGameId, true);
    await db.nightGame.update({
      where: { id: nightGameId },
      data: { winnerParticipantId: g.winnerParticipantId },
    });
    await syncNightGamePlayers(nightGameId, g.playerParticipantIds);
  }

  await db.night.update({
    where: { id: nightId },
    data: { recapClosedAt: new Date() },
  });
  return { ok: true };
}

/**
 * Les soirées dont le bilan est à rappeler sur l'accueil : terminées
 * depuis moins de RECAP_REMINDER_DAYS jours, bilan pas fait, aucun jeu
 * coché. La plus récente d'abord.
 */
export async function listNightsAwaitingRecap(now: Date) {
  const since = new Date(now.getTime() - RECAP_REMINDER_DAYS * 86_400_000);
  const nights = await db.night.findMany({
    where: { date: { gte: since, lte: now }, recapClosedAt: null, datePending: false },
    orderBy: { date: "desc" },
    select: {
      id: true,
      title: true,
      date: true,
      datePending: true,
      recapClosedAt: true,
      _count: { select: { nightGames: { where: { wasPlayed: true } } } },
    },
  });
  return nights
    .map((n) => ({ ...n, anyPlayed: n._count.nightGames > 0 }))
    .filter((n) => shouldRemindRecap(n, now))
    .map(({ id, title, date }) => ({ id, title, date }));
}

/**
 * Pour « Ta partie » (guide des règles) : les « oui » d'une soirée, dont le
 * nombre de joueurs suggéré est tiré (oui + l'organisateur). null pendant
 * un sondage de date (on ne sait pas encore qui vient) ou sans aucun oui.
 */
export async function getNightYesForGuest(
  shareCode: string,
): Promise<{ title: string; yes: number } | null> {
  const night = await db.night.findUnique({
    where: { shareCode },
    select: {
      title: true,
      datePending: true,
      _count: { select: { participants: { where: { rsvp: "YES" } } } },
    },
  });
  if (!night || night.datePending || night._count.participants === 0) return null;
  return { title: night.title, yes: night._count.participants };
}

/**
 * Même chose côté propriétaire : la prochaine soirée qui a ce jeu au
 * programme, si elle se tient dans les `days` jours (ou a commencé il y a
 * moins de 12 h : la soirée en cours).
 */
export async function getUpcomingNightYesForGame(
  gameId: string,
  now: Date,
  days = 2,
): Promise<{ title: string; yes: number } | null> {
  const night = await db.night.findFirst({
    where: {
      datePending: false,
      date: {
        gte: new Date(now.getTime() - 12 * 60 * 60 * 1000),
        lte: new Date(now.getTime() + days * 24 * 60 * 60 * 1000),
      },
      nightGames: { some: { gameId } },
    },
    orderBy: { date: "asc" },
    select: {
      title: true,
      _count: { select: { participants: { where: { rsvp: "YES" } } } },
    },
  });
  if (!night || night._count.participants === 0) return null;
  return { title: night.title, yes: night._count.participants };
}

/**
 * Pour la fin du chemin de Griotte (guide des règles, côté invité) : le jeu
 * de cette soirée et si cet invité a déjà dit qu'il en connaît les règles.
 * null : jeu hors de la soirée, ou soirée terminée.
 */
export async function getGuestKnownState(
  shareCode: string,
  gameId: string,
  participantId: string,
): Promise<{ nightGameId: string; known: boolean } | null> {
  const nightGame = await db.nightGame.findFirst({
    where: { gameId, night: { shareCode } },
    select: {
      id: true,
      night: { select: { date: true } },
      knownBy: { where: { participantId }, select: { participantId: true } },
    },
  });
  if (!nightGame || isNightOver(nightGame.night.date, new Date())) return null;
  return { nightGameId: nightGame.id, known: nightGame.knownBy.length > 0 };
}

// Compare le choix affiché à celui en base pour éviter qu'un deuxième
// onglet écrase une décision plus récente. La proposition doit appartenir
// à cette soirée, y compris si elle est retirée pendant la confirmation.
export async function saveNightChoice(
  ownerId: string,
  nightId: string,
  expected: string | null,
  proposalId: string | null,
) {
  const result = await db.night.updateMany({
    where: {
      id: nightId,
      ownerId,
      chosenProposalId: expected,
      datePending: false,
      date: { gt: new Date(Date.now() - NIGHT_DURATION_MS) },
      ...(proposalId ? {
        nightGames: { some: { id: proposalId, game: { partedAt: null, parentGameId: null } } },
      } : {}),
    },
    data: { chosenProposalId: proposalId },
  });
  return result.count === 1;
}
