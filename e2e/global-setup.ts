// Setup global E2E : migre la base dédiée (E2E_DATABASE_URL) puis seed le
// minimum : un owner + une soirée future avec un jeu proposé.
//
// Idempotent (upserts) : relançable sans reset. La config a déjà validé la
// présence d'E2E_DATABASE_URL.
//
// Une exception : les guides des règles sont effacés à chaque lancement.
// Plusieurs parcours en importent un sur E2E Catan et supposent de partir
// sans guide ; un guide resté d'un lancement précédent les faisait échouer
// à tort en local (la CI, elle, part d'une base neuve).

import { execSync } from "node:child_process";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";

export const E2E_OWNER = {
  email: "e2e@example.com",
  password: "e2e-password-123",
  name: "E2E Owner",
};
export const E2E_NIGHT_SHARECODE = "e2etest1";

export default async function globalSetup() {
  const url = process.env.E2E_DATABASE_URL!;

  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });

  const db = new PrismaClient({ datasources: { db: { url } } });
  try {
    await db.rulesGuide.deleteMany();
    const passwordHash = await hash(E2E_OWNER.password, 10);
    const owner = await db.user.upsert({
      where: { email: E2E_OWNER.email },
      create: {
        email: E2E_OWNER.email,
        name: E2E_OWNER.name,
        passwordHash,
      },
      update: { passwordHash },
    });

    const game = await db.game.upsert({
      where: { slug: "e2e-catan" },
      create: {
        name: "E2E Catan",
        slug: "e2e-catan",
        minPlayers: 3,
        maxPlayers: 4,
      },
      update: {},
    });

    // Une aide de jeu à plusieurs fiches, pour les parcours du mode table.
    const aid = {
      setup: [{ title: "Poser le plateau" }],
      turnOrder: [
        { title: "Lancer les dés", summary: "Tout le monde récolte." },
        { title: "Construire", summary: "Dépense tes ressources." },
      ],
      actions: [],
      faq: [{ q: "Peut-on échanger ?", a: "Oui, à son tour." }],
      lexicon: [],
      icons: [],
      scoring: { endConditions: ["10 points"], main: "Le premier à 10 gagne." },
      tableNotes: ["Le voleur bouge sur un 7"],
    };
    await db.playerAid.upsert({
      where: { gameId: game.id },
      create: { gameId: game.id, content: aid },
      update: { content: aid },
    });

    const inAWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const night = await db.night.upsert({
      where: { shareCode: E2E_NIGHT_SHARECODE },
      create: {
        ownerId: owner.id,
        shareCode: E2E_NIGHT_SHARECODE,
        title: "Soirée E2E",
        date: inAWeek,
      },
      update: { date: inAWeek },
    });

    await db.nightGame.upsert({
      where: { nightId_gameId: { nightId: night.id, gameId: game.id } },
      create: { nightId: night.id, gameId: game.id },
      update: {},
    });
  } finally {
    await db.$disconnect();
  }
}
