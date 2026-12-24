// Recette OAuth uniquement. Refuse les bases qui ne sont pas explicitement isolées.
const { PrismaClient } = require("@prisma/client");
const { randomBytes, createHash } = require("node:crypto");
const db = new PrismaClient();
async function main() {
  const database = new URL(process.env.DATABASE_URL || "");
  if (process.env.MPG_OAUTH_RECETTE !== "true" || database.hostname !== "preprod-db"
    || database.pathname !== "/mpg_preprod" || process.env.OWNER_EMAIL !== "oauth-recette@example.invalid") {
    throw new Error("Refus : environnement de recette isolé requis.");
  }
  const owner = await db.user.findUniqueOrThrow({ where: { email: "oauth-recette@example.invalid" } });
  if (await db.user.count() !== 1) throw new Error("La recette doit contenir seulement son propriétaire fictif.");
  const fixture = [
    { slug: "oauth-recette-foret", name: "Recette · La Forêt fictive", minPlayers: 2, maxPlayers: 4 },
    { slug: "oauth-recette-etoiles", name: "Recette · Les Étoiles fictives", minPlayers: 1, maxPlayers: 5 },
  ];
  for (const game of fixture) await db.game.upsert({ where: { slug: game.slug }, update: {}, create: game });
  const issuer = process.env.MPG_MCP_OAUTH_ISSUER;
  const resource = process.env.MPG_MCP_OAUTH_RESOURCE;
  const subject = process.env.MPG_RECETTE_SUBJECT;
  const client = process.env.MPG_RECETTE_CLIENT_ID;
  if (!issuer || !resource || !subject || !client) throw new Error("Liaison de recette absente.");
  const oauthSubjectKey = createHash("sha256").update(JSON.stringify([issuer, resource, subject, client])).digest("hex");
  const existing = await db.mcpGrant.findUnique({ where: { oauthSubjectKey } });
  if (existing) {
    if (existing.revokedAt || existing.expiresAt <= new Date() || existing.scopes.length !== 1 || existing.scopes[0] !== "library.read") {
      throw new Error("Liaison existante non sûre : créer un nouveau client de recette.");
    }
  } else {
    await db.mcpGrant.create({ data: {
      ownerId: owner.id, label: "Michel recette lecture seule", tokenHash: randomBytes(32).toString("hex"),
      oauthSubjectKey, scopes: ["library.read"], expiresAt: new Date(Date.now() + 2 * 86400000),
    } });
  }
  console.log("Recette initialisée : deux jeux fictifs, accès library.read uniquement.");
}
main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
