// Prêts de jeux (Mes listes → Prêts). SEUL module autorisé à toucher Prisma
// pour les prêts (cf. CLAUDE.md, couches). Les écritures sont appelées
// UNIQUEMENT depuis une Server Action (auth + Zod faits en amont).

import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { findOrCreatePlayer } from "@/server/players";

/** Le jeu n'existe pas, ou n'est plus sur l'étagère (parti). */
export class GameNotLendableError extends Error {
  constructor() {
    super("Seuls les jeux de ta collection peuvent être prêtés.");
  }
}

/** Le jeu a déjà un prêt en cours (index "Loan_one_active_per_game"). */
export class GameAlreadyLentError extends Error {
  constructor() {
    super("Ce jeu est déjà prêté. Marque-le comme rendu d'abord.");
  }
}

/**
 * Prête un jeu possédé à un ami, retrouvé ou ajouté au carnet par son
 * prénom (comme à la saisie d'une partie).
 *
 * « Un seul prêt en cours » est tenu par l'index unique partiel en base,
 * pas par une lecture préalable : deux prêts simultanés du même jeu
 * passeraient sinon tous les deux. On tente l'insertion et on traduit P2002.
 */
export async function lendGame(input: {
  gameId: string;
  borrowerName: string;
  lentAt: Date;
}, client: Prisma.TransactionClient = db): Promise<{ id: string }> {
  const game = await client.game.findUnique({
    where: { id: input.gameId },
    select: { partedAt: true },
  });
  if (!game || game.partedAt) throw new GameNotLendableError();

  const player = await findOrCreatePlayer(input.borrowerName, client);
  try {
    return await client.loan.create({
      data: { gameId: input.gameId, playerId: player.id, lentAt: input.lentAt },
      select: { id: true },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new GameAlreadyLentError();
    }
    throw err;
  }
}

/**
 * Marque un prêt comme rendu. La ligne reste (l'historique) ; un second
 * appel ne change rien. Retourne le jeu, pour revalider sa fiche.
 */
export async function returnLoan(
  loanId: string,
  note: string | null = null,
  client: Prisma.TransactionClient = db,
): Promise<{ gameId: string } | null> {
  const loan = await client.loan.findUnique({
    where: { id: loanId },
    select: { gameId: true, returnedAt: true },
  });
  if (!loan) return null;
  if (loan.returnedAt == null) {
    await client.loan.update({
      where: { id: loanId },
      data: { returnedAt: new Date(), returnNote: note },
    });
  }
  return { gameId: loan.gameId };
}

const ACTIVE_LOAN_SELECT = {
  id: true,
  lentAt: true,
  player: { select: { name: true } },
  game: {
    select: {
      id: true,
      name: true,
      imageUrl: true,
      thumbnailUrl: true,
    },
  },
} satisfies Prisma.LoanSelect;

export type ActiveLoan = Prisma.LoanGetPayload<{
  select: typeof ACTIVE_LOAN_SELECT;
}>;

/**
 * Les jeux actuellement prêtés, les plus anciens d'abord : ceux qui
 * traînent sont ceux qu'il faut aller récupérer.
 */
export async function listActiveLoans(): Promise<ActiveLoan[]> {
  return db.loan.findMany({
    where: { returnedAt: null },
    orderBy: { lentAt: "asc" },
    select: ACTIVE_LOAN_SELECT,
  });
}

/** La dernière note de retour encore ouverte pour ce jeu, ou null. */
export async function getOpenReturnNote(gameId: string) {
  return db.loan.findFirst({
    where: { gameId, returnNote: { not: null } },
    orderBy: { returnedAt: "desc" },
    select: {
      id: true,
      returnNote: true,
      returnedAt: true,
      player: { select: { name: true } },
    },
  });
}

/** « C'est réglé » : la note n'a plus lieu d'être affichée. */
export async function clearReturnNote(
  loanId: string,
): Promise<{ gameId: string } | null> {
  const loan = await db.loan.findUnique({
    where: { id: loanId },
    select: { gameId: true },
  });
  if (!loan) return null;
  await db.loan.update({ where: { id: loanId }, data: { returnNote: null } });
  return loan;
}
