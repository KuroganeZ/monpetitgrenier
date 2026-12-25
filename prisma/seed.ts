// Données de démo pour le développement.
//
// Lance via : npm run db:seed
// Ou : npm run db:reset (qui drop la base, ré-applique les migrations, puis seed).
//
// Le script est destructif : il vide TOUTES les tables avant de recréer.

import "dotenv/config";
import { hash } from "bcryptjs";
import { GameSource, Rsvp } from "@prisma/client";
import { db } from "../src/lib/db";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

const GAMES_DATA = [
  {
    name: "Catan",
    minPlayers: 3,
    maxPlayers: 4,
    durationMin: 60,
    durationMax: 120,
    complexity: 2.3,
    minAge: 10,
    publisher: "Kosmos",
    designer: "Klaus Teuber",
    description:
      "Le classique de la gestion de ressources : récoltez du blé, du bois, des moutons et construisez routes, villages et villes.",
  },
  {
    name: "Dixit",
    minPlayers: 3,
    maxPlayers: 6,
    durationMin: 30,
    durationMax: 30,
    complexity: 1.2,
    minAge: 8,
    publisher: "Libellud",
    designer: "Jean-Louis Roubira",
    description:
      "Jeu d'ambiance basé sur l'imagination : décrivez votre carte de façon ni trop évidente, ni trop obscure.",
  },
  {
    name: "Codenames",
    minPlayers: 2,
    maxPlayers: 8,
    durationMin: 15,
    durationMax: 30,
    complexity: 1.3,
    minAge: 14,
    publisher: "Czech Games Edition",
    designer: "Vlaada Chvátil",
    description:
      "Deux équipes d'espions s'affrontent. Les maîtres-espions donnent un seul mot indice pour faire deviner plusieurs cartes à leur équipe.",
  },
  {
    name: "7 Wonders",
    minPlayers: 3,
    maxPlayers: 7,
    durationMin: 30,
    durationMax: 45,
    complexity: 2.3,
    minAge: 10,
    publisher: "Repos Production",
    designer: "Antoine Bauza",
    description:
      "Bâtissez votre civilisation antique en draftant des cartes : ressources, militaire, sciences ou monuments.",
  },
  {
    name: "Splendor",
    minPlayers: 2,
    maxPlayers: 4,
    durationMin: 30,
    durationMax: 30,
    complexity: 1.8,
    minAge: 10,
    publisher: "Space Cowboys",
    designer: "Marc André",
    description:
      "Devenez un marchand de gemmes à la Renaissance. Achetez des mines, attirez des nobles, accumulez les points.",
  },
  {
    name: "Carcassonne",
    minPlayers: 2,
    maxPlayers: 5,
    durationMin: 30,
    durationMax: 45,
    complexity: 1.9,
    minAge: 7,
    publisher: "Hans im Glück",
    designer: "Klaus-Jürgen Wrede",
    description:
      "Posez des tuiles pour construire villes, routes et abbayes, et placez vos partisans pour marquer des points.",
  },
  {
    name: "Just One",
    minPlayers: 3,
    maxPlayers: 7,
    durationMin: 20,
    durationMax: 20,
    complexity: 1.0,
    minAge: 8,
    publisher: "Repos Production",
    designer: "Ludovic Roudy & Bruno Sautter",
    description:
      "Jeu coopératif où chaque joueur donne un indice d'un seul mot pour faire deviner un mot mystère — mais les indices identiques s'annulent !",
  },
  {
    name: "Azul",
    minPlayers: 2,
    maxPlayers: 4,
    durationMin: 30,
    durationMax: 45,
    complexity: 1.8,
    minAge: 8,
    publisher: "Plan B Games",
    designer: "Michael Kiesling",
    description:
      "Composez des motifs d'azulejos sur le mur du palais royal portugais. Visuellement magnifique, tactique et fluide.",
  },
  {
    name: "Wingspan",
    minPlayers: 1,
    maxPlayers: 5,
    durationMin: 40,
    durationMax: 70,
    complexity: 2.4,
    minAge: 10,
    publisher: "Stonemaier Games",
    designer: "Elizabeth Hargrave",
    description:
      "Attirez et observez des oiseaux dans votre réserve naturelle. Combos puissants, illustrations sublimes.",
  },
  {
    name: "Skyjo",
    minPlayers: 2,
    maxPlayers: 8,
    durationMin: 15,
    durationMax: 30,
    complexity: 1.0,
    minAge: 8,
    publisher: "Magilano",
    designer: "Alexander Bernhardt",
    description:
      "Jeu de cartes addictif : retournez, échangez, déduisez. Le plus petit score gagne, parties courtes et nerveuses.",
  },
];

// Notes personnelles sur 10 (1..10), stockées telles quelles. Cf. src/lib/rating.ts.
const PERSONAL_NOTES = [
  {
    gameName: "Codenames",
    rating: 10,
    comment: "Mon chouchou pour les apéros à 6+.",
  },
  {
    gameName: "Wingspan",
    rating: 8,
    comment: "Magnifique, mais à éviter si on est plus de 4.",
  },
  { gameName: "Skyjo", rating: 9, comment: "Top pour finir une soirée." },
  { gameName: "Catan", rating: 6, comment: "Solide mais long à 4 joueurs." },
];

async function cleanDatabase() {
  console.log("[seed] Nettoyage de la base...");
  await db.vote.deleteMany();
  await db.nightGame.deleteMany();
  await db.participant.deleteMany();
  await db.night.deleteMany();
  await db.personalGameNote.deleteMany();
  await db.game.deleteMany();
  await db.user.deleteMany();
}

async function main() {
  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;
  const name = process.env.OWNER_NAME;
  if (!email || !password || !name) {
    throw new Error(
      "OWNER_EMAIL, OWNER_PASSWORD et OWNER_NAME doivent être définis dans .env",
    );
  }

  await cleanDatabase();

  console.log("[seed] Création du propriétaire...");
  const passwordHash = await hash(password, 10);
  const user = await db.user.create({
    data: { email, name, passwordHash },
  });

  console.log(`[seed] Création de ${GAMES_DATA.length} jeux...`);
  const games = await Promise.all(
    GAMES_DATA.map((g) =>
      db.game.create({
        data: { ...g, slug: slugify(g.name), source: GameSource.MANUAL },
      }),
    ),
  );

  console.log("[seed] Création des notes personnelles...");
  for (const note of PERSONAL_NOTES) {
    const game = games.find((g) => g.name === note.gameName);
    if (!game) continue;
    await db.personalGameNote.create({
      data: {
        userId: user.id,
        gameId: game.id,
        rating: note.rating,
        comment: note.comment,
      },
    });
  }

  console.log("[seed] Création d'une soirée démo...");
  const nightDate = new Date();
  nightDate.setDate(nightDate.getDate() + 5);
  nightDate.setHours(19, 30, 0, 0);
  const night = await db.night.create({
    data: {
      ownerId: user.id,
      shareCode: "demo1234",
      title: "Soirée jeux samedi",
      date: nightDate,
      location: "Chez moi, 17 rue des Lilas",
      description: "Apporte un truc à grignoter !",
    },
  });

  console.log("[seed] Création des participants...");
  const alternativeDate = new Date(nightDate);
  alternativeDate.setDate(alternativeDate.getDate() + 7);
  const [alice, bob, charlie] = await Promise.all([
    db.participant.create({
      data: {
        nightId: night.id,
        cookieId: "demo-cookie-alice",
        name: "Alice",
        rsvp: Rsvp.YES,
      },
    }),
    db.participant.create({
      data: {
        nightId: night.id,
        cookieId: "demo-cookie-bob",
        name: "Bob",
        rsvp: Rsvp.YES,
      },
    }),
    db.participant.create({
      data: {
        nightId: night.id,
        cookieId: "demo-cookie-charlie",
        name: "Charlie",
        rsvp: Rsvp.MAYBE,
      },
    }),
    db.participant.create({
      data: {
        nightId: night.id,
        cookieId: "demo-cookie-diana",
        name: "Diana",
        rsvp: Rsvp.NO,
        alternativeDate,
      },
    }),
  ]);

  console.log("[seed] Proposition de 3 jeux pour la soirée...");
  const proposedNames = ["Codenames", "Just One", "7 Wonders"];
  const [codenamesNG, justOneNG, sevenWondersNG] = await Promise.all(
    proposedNames.map(async (gameName) => {
      const game = games.find((g) => g.name === gameName);
      if (!game) throw new Error(`Jeu ${gameName} introuvable`);
      return db.nightGame.create({
        data: { nightId: night.id, gameId: game.id },
      });
    }),
  );

  console.log("[seed] Enregistrement des votes...");
  await db.vote.createMany({
    data: [
      { nightGameId: codenamesNG.id, participantId: alice.id },
      { nightGameId: justOneNG.id, participantId: alice.id },
      { nightGameId: codenamesNG.id, participantId: bob.id },
      { nightGameId: sevenWondersNG.id, participantId: bob.id },
      { nightGameId: codenamesNG.id, participantId: charlie.id },
    ],
  });

  console.log("[seed] Terminé.");
  console.log(`        Propriétaire : ${user.email}`);
  console.log(`        Soirée démo  : /n/${night.shareCode}`);
  console.log(
    `        ${GAMES_DATA.length} jeux, ${PERSONAL_NOTES.length} notes perso, 4 participants, ${proposedNames.length} jeux proposés, 5 votes`,
  );
}

main()
  .catch((e) => {
    console.error("[seed] Erreur :", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
