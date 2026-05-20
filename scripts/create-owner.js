// Création du compte propriétaire en production — à lancer UNE FOIS après
// le premier déploiement.
//
// Idempotent : si un User avec cet email existe déjà, le script ne fait
// rien (ni création, ni écrasement, ni reset de mot de passe).
//
// Pourquoi en JS pur (et pas TS comme prisma/seed.ts) ?
//   Ce script doit pouvoir tourner DANS le container runner Docker, qui
//   n'a pas `tsx`/`typescript` (image standalone minimaliste). En restant
//   en JavaScript natif, on lance via `node` directement, sans étape de
//   compilation.
//
// Lancement en prod (depuis le NAS, à la racine du repo cloné) :
//   docker compose exec app node scripts/create-owner.js
//
// Les variables OWNER_EMAIL, OWNER_PASSWORD, OWNER_NAME sont lues dans
// l'environnement (injectées par env_file dans docker-compose).

const { PrismaClient } = require("@prisma/client");
const { hash } = require("bcryptjs");

const db = new PrismaClient();

async function main() {
  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;
  const name = process.env.OWNER_NAME;

  if (!email || !password || !name) {
    throw new Error(
      "OWNER_EMAIL, OWNER_PASSWORD et OWNER_NAME doivent être définis dans l'environnement.",
    );
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(
      `[create-owner] Un compte existe déjà pour ${email} — rien à faire.`,
    );
    return;
  }

  const passwordHash = await hash(password, 10);
  const user = await db.user.create({
    data: { email, name, passwordHash },
  });

  console.log(`[create-owner] Compte créé : ${user.email} (${user.name}).`);
  console.log("[create-owner] Tu peux maintenant te connecter sur /login.");
}

main()
  .catch((e) => {
    console.error("[create-owner] Erreur :", e);
    process.exit(1);
  })
  .finally(async () => {
    db.$disconnect();
  });
