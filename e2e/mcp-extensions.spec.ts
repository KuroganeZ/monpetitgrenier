import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";

test("MCP : rattacher une extension avec versions, audit et contraintes de relation", async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: "e2e@example.com" } });
  const label = `MCP-extension-${randomUUID()}`;
  const makeGame = (suffix: string, partedAt?: Date) => db.game.create({
    data: { name: `${label}-${suffix}`, slug: randomUUID(), minPlayers: 2, maxPlayers: 4, description: "Test", partedAt },
  });
  const base = await makeGame("base");
  const other = await makeGame("other");
  const extension = await makeGame("extension");
  const spare = await makeGame("spare");
  const archived = await makeGame("archive", new Date());
  const token = `mpg_${randomBytes(32).toString("base64url")}`;
  const grant = await db.mcpGrant.create({ data: {
    ownerId: owner.id, label, tokenHash: createHash("sha256").update(token).digest("hex"),
    scopes: ["library.read", "library.games.write"], expiresAt: new Date(Date.now() + 600000),
  } });
  const client = new Client({ name: "test-extension", version: "1" });
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost:3100/api/mcp"), { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  const read = async (gameId: string) => {
    const response = await client.callTool({ name: "game_get", arguments: { gameId } });
    expect(response.isError).not.toBe(true);
    return JSON.parse((response.content as { text: string }[])[0].text);
  };
  const argsFor = async (parentId: string, extensionId: string) => ({
    requestId: randomUUID(), parentId, extensionId,
    parentVersion: (await read(parentId)).version, version: (await read(extensionId)).version,
  });
  const link = (args: Record<string, unknown>) => client.callTool({ name: "game_link_extension", arguments: args });
  try {
    await client.connect(transport);
    expect((await client.listTools()).tools.some(t => t.name === "game_link_extension")).toBe(true);
    const args = await argsFor(base.id, extension.id);
    // Un ancien parent/une ancienne extension ne peuvent pas etre lies.
    expect((await link({ ...args, parentVersion: "0".repeat(64) })).isError).toBe(true);
    expect((await link({ ...args, version: "0".repeat(64) })).isError).toBe(true);
    const initial = await read(extension.id);
    const result = await link(args);
    expect(result.isError, JSON.stringify(result.content)).not.toBe(true);
    const after = await read(extension.id);
    expect(after.value.parentGameId).toBe(base.id);
    expect(after.value).toEqual({ ...initial.value, parentGameId: base.id, updatedAt: after.value.updatedAt });
    expect(await db.game.findUniqueOrThrow({ where: { id: base.id }, include: { extensions: { select: { id: true } } } }))
      .toHaveProperty("extensions", [{ id: extension.id }]);
    // Postgres JSONB peut réordonner les clés du résultat d'audit au rejeu.
    const replay = await link(args);
    expect(replay.isError).not.toBe(true);
    expect(JSON.parse((replay.content as { text: string }[])[0].text))
      .toEqual(JSON.parse((result.content as { text: string }[])[0].text));
    expect((await link({ ...args, parentId: other.id })).isError).toBe(true);
    expect((await link(await argsFor(other.id, extension.id))).isError).toBe(true);
    expect((await link(await argsFor(extension.id, spare.id))).isError).toBe(true);
    expect((await link(await argsFor(other.id, base.id))).isError).toBe(true);
    expect((await link(await argsFor(spare.id, spare.id))).isError).toBe(true);
    expect((await link(await argsFor(base.id, archived.id))).isError).toBe(true);
    expect((await link(await argsFor(archived.id, spare.id))).isError).toBe(true);
    expect((await read(extension.id)).value.parentGameId).toBe(base.id);
    expect((await read(spare.id)).value.parentGameId).toBeNull();
    const traces = await db.mcpChange.findMany({ where: { grantId: grant.id } });
    expect(traces).toHaveLength(1);
    expect(traces[0].tool).toBe("game_link_extension");
    expect(traces[0].result).toMatchObject({ before: { parentGameId: null }, after: { id: extension.id, parentGameId: base.id } });
    // Deux intentions concurrentes sur la même extension : un seul parent et une seule trace.
    const competing = await Promise.all([argsFor(base.id, spare.id), argsFor(other.id, spare.id)]);
    const outcomes = await Promise.all(competing.map(link));
    expect(outcomes.filter(result => !result.isError)).toHaveLength(1);
    expect([base.id, other.id]).toContain((await read(spare.id)).value.parentGameId);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(2);

    await db.mcpGrant.update({ where: { id: grant.id }, data: { scopes: ["library.read"] } });
    expect((await client.listTools()).tools.some(t => t.name === "game_link_extension")).toBe(false);
    expect((await link(await argsFor(other.id, spare.id))).isError).toBe(true);
  } finally {
    await client.close();
    await db.mcpChange.deleteMany({ where: { grantId: grant.id } });
    await db.mcpGrant.delete({ where: { id: grant.id } });
    await db.game.deleteMany({ where: { id: { in: [extension.id, spare.id, archived.id] } } });
    await db.game.deleteMany({ where: { id: { in: [base.id, other.id] } } });
    await db.$disconnect();
  }
});
