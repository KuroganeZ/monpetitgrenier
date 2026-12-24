// Administration locale uniquement, via l'accès opérateur existant à la base.
const { PrismaClient } = require("@prisma/client");
const { randomBytes, createHash } = require("node:crypto");

const db = new PrismaClient();
const allowed = new Set(require("../src/server/mcp/scopes.json"));

async function main() {
  const [command, labelOrId, days, ...scopes] = process.argv.slice(2);
  const owners = await db.user.findMany({ select: { id: true }, take: 2 });
  if (owners.length !== 1) throw new Error("Un seul propriétaire doit exister.");
  const ownerId = owners[0].id;

  if (command === "list") {
    console.table(await db.mcpGrant.findMany({ where: { ownerId }, select: { id: true, label: true, scopes: true, expiresAt: true, revokedAt: true } }));
    return;
  }
  if (command === "revoke" && labelOrId) {
    const result = await db.mcpGrant.updateMany({ where: { id: labelOrId, ownerId, revokedAt: null }, data: { revokedAt: new Date() } });
    console.log(`Autorisations révoquées : ${result.count}`);
    return;
  }
  // Autorisation OAuth liée à l'identité exacte établie par le fournisseur, pas à l'email.
  if (command === "oauth-create") {
    const [issuer, resource, subject, client, ...permissions] = scopes;
    const lifetime = Number(days);
    if (!labelOrId || labelOrId.length > 120 || !Number.isInteger(lifetime) || lifetime < 1 || lifetime > 90
      || !issuer || !resource || !subject || !client || !permissions.length || permissions.some(scope => !allowed.has(scope))) {
      throw new Error("Usage: mcp-grant.js oauth-create <label> <jours 1-90> <issuer> <resource> <subject> <client-id> <scopes...>");
    }
    const i = new URL(issuer);
    const r = new URL(resource);
    if ([i,r].some(url => url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      || r.pathname !== "/api/mcp" || r.href !== resource) throw new Error("URL OAuth invalide.");
    const oauthSubjectKey = createHash("sha256").update(JSON.stringify([issuer, resource, subject, client])).digest("hex");
    const grant = await db.mcpGrant.create({ data: {
      ownerId, label: labelOrId, scopes: [...new Set(permissions)],
      // Empreinte aléatoire : aucun jeton opérateur n'est émis pour cette liaison.
      tokenHash: randomBytes(32).toString("hex"), oauthSubjectKey,
      expiresAt: new Date(Date.now() + lifetime * 86400000),
    }, select: { id: true } });
    console.log(JSON.stringify({ grantId: grant.id }));
    return;
  }
  const lifetime = Number(days);
  if (command !== "create" || !labelOrId || labelOrId.length > 120 || !Number.isInteger(lifetime) || lifetime < 1 || lifetime > 90 || !scopes.length || scopes.some(scope => !allowed.has(scope))) {
    throw new Error("Usage: mcp-grant.js create <label> <jours 1-90> <scopes...> | list | revoke <id>");
  }
  if (scopes.includes("library.rating.write") && !scopes.includes("library.read")) {
    throw new Error("library.rating.write exige library.read pour obtenir la version de la note.");
  }
  const token = `mpg_${randomBytes(32).toString("base64url")}`;
  const grant = await db.mcpGrant.create({ data: {
    ownerId, label: labelOrId, scopes: [...new Set(scopes)],
    tokenHash: createHash("sha256").update(token).digest("hex"),
    expiresAt: new Date(Date.now() + lifetime * 86400000),
  }, select: { id: true } });
  console.log(JSON.stringify({ grantId: grant.id, token }));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => db.$disconnect());
