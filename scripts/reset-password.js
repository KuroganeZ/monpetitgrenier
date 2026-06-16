// Réinitialisation du mot de passe du propriétaire — voie de récupération
// « mot de passe oublié » (il n'y a pas d'e-mail de reset : pas de service
// mail dans cette app auto-hébergée).
//
// Pourquoi en JS pur ? Même raison que create-owner.js : tourner dans le
// container runner standalone, sans tsx/typescript.
//
// Utilisation (depuis le NAS, à la racine du repo cloné) :
//   1. Éditer OWNER_PASSWORD dans .env avec le NOUVEAU mot de passe.
//   2. docker compose exec app node scripts/reset-password.js
//
// Lit OWNER_EMAIL (le compte à réinitialiser) et OWNER_PASSWORD (le nouveau
// mot de passe) dans l'environnement (injectés par env_file).
//
// Note verrou : le verrouillage anti-bruteforce du login est EN MÉMOIRE
// (5 échecs / 15 min). Il se purge tout seul après 15 min OU au redémarrage
// du container. Si tu es verrouillé et pressé :
//   docker compose restart app
// déverrouille immédiatement.

const { PrismaClient } = require("@prisma/client");
const { hash } = require("bcryptjs");

const db = new PrismaClient();

async function main() {
  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "OWNER_EMAIL et OWNER_PASSWORD (le nouveau mot de passe) doivent être définis dans l'environnement.",
    );
  }

  if (password.length < 8) {
    throw new Error(
      "Le nouveau mot de passe doit faire au moins 8 caractères.",
    );
  }

  const existing = await db.user.findUnique({ where: { email } });
  if (!existing) {
    throw new Error(
      `Aucun compte pour ${email}. Utilise plutôt scripts/create-owner.js pour le créer.`,
    );
  }

  const passwordHash = await hash(password, 10);
  await db.user.update({ where: { email }, data: { passwordHash } });

  console.log(`[reset-password] Mot de passe réinitialisé pour ${email}.`);
  console.log(
    "[reset-password] Si le compte était verrouillé, redémarre le container " +
      "(docker compose restart app) pour lever le verrou immédiatement.",
  );
}

main()
  .catch((e) => {
    console.error("[reset-password] Erreur :", e);
    process.exit(1);
  })
  .finally(async () => {
    db.$disconnect();
  });
