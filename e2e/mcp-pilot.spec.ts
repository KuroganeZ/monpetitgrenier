import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";

test("MCP : lecture, modification, vérification, rejeu, conflit, révocation", async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: "e2e@example.com" } });
  const game = await db.game.create({ data: { name: "MCP test", slug: randomUUID(), minPlayers: 1, maxPlayers: 4 } });
  const token = `mpg_${randomBytes(32).toString("base64url")}`;
  const grant = await db.mcpGrant.create({ data: {
    ownerId: owner.id, label: "MCP test", tokenHash: createHash("sha256").update(token).digest("hex"),
    scopes: ["library.read", "library.rating.write"], expiresAt: new Date(Date.now() + 600000),
  } });
  const client = new Client({ name: "test", version: "1" });
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost:3100/api/mcp"), { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  try {
    await client.connect(transport);
    expect((await client.listTools()).tools.map(tool => tool.name)).toEqual(["library_list", "library_get", "library_set_rating", "game_get", "game_focus_get", "game_focus_list"]);
    const read = async () => {
      const response = await client.callTool({ name: "library_get", arguments: { gameId: game.id } });
      expect(response.isError).not.toBe(true);
      const content = response.content as { type: "text"; text: string }[];
      return JSON.parse(content[0].text);
    };
    const initial = await read();
    expect(initial.rating).toBeNull();
    const args = { gameId: game.id, rating: 8.5, version: initial.version, requestId: randomUUID() };
    const write = () => client.callTool({ name: "library_set_rating", arguments: args });
    expect((await write()).isError).not.toBe(true);
    expect((await read()).rating).toBe(8.5);
    const listed = (await client.listTools()).tools.find(tool => tool.name === "library_set_rating");
    expect(JSON.stringify(listed?.inputSchema)).toContain('"multipleOf":0.5');
    expect((await write()).isError).not.toBe(true);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(1);
    expect((await client.callTool({ name: "library_set_rating", arguments: { ...args, requestId: randomUUID(), rating: 9 } })).isError).toBe(true);
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(8.5);
    const current = await read();
    expect((await client.callTool({ name: "library_set_rating", arguments: { ...args, version: current.version, requestId: randomUUID(), rating: 8.25 } })).isError).toBe(true);
    expect((await read()).rating).toBe(8.5);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(1);
    const concurrent = await Promise.all([6.5, 9.5].map(rating => client.callTool({ name: "library_set_rating", arguments: { ...args, version: current.version, requestId: randomUUID(), rating } })));
    expect(concurrent.filter(result => !result.isError)).toHaveLength(1);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(2);
    const latest = await read();
    expect([6.5, 9.5]).toContain(latest.rating);
    expect((await client.callTool({ name: "library_set_rating", arguments: { ...args, version: latest.version, requestId: randomUUID(), rating: null } })).isError).not.toBe(true);
    expect((await read()).rating).toBeNull();
    const guest = await db.night.findFirstOrThrow({ where: { ownerId: owner.id }, select: { shareCode: true } });
    expect((await fetch("http://localhost:3100/api/mcp", { method: "POST", headers: { Authorization: `Bearer ${guest.shareCode}` } })).status).toBe(401);
    await db.mcpGrant.update({ where: { id: grant.id }, data: { revokedAt: new Date() } });
    await expect(client.listTools()).rejects.toThrow();
  } finally {
    await client.close();
    await db.mcpChange.deleteMany({ where: { grantId: grant.id } });
    await db.mcpGrant.delete({ where: { id: grant.id } });
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
import { readFileSync } from "node:fs";
import { defaultGameFormValues } from "../src/lib/validation/game";
import allScopes from "../src/server/mcp/scopes.json";

test("MCP : parcours métier étendu avec audit et séparation des liens invités", async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: "e2e@example.com" } });
  const token = `mpg_${randomBytes(32).toString("base64url")}`;
  const label = `MCP-${randomUUID().slice(0, 8)}`;
  const grant = await db.mcpGrant.create({ data: {
    ownerId: owner.id, label, tokenHash: createHash("sha256").update(token).digest("hex"),
    scopes: allScopes, expiresAt: new Date(Date.now() + 600000),
  } });
  const client = new Client({ name: "test", version: "1" });
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost:3100/api/mcp"), { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const response = await client.callTool({ name, arguments: args });
    const content = response.content as { type: "text"; text: string }[];
    expect(response.isError, `${name}: ${content[0]?.text}`).not.toBe(true);
    return JSON.parse(content[0].text);
  };
  const write = (name: string, args: Record<string, unknown>) => call(name, { requestId: randomUUID(), ...args });
  try {
    await client.connect(transport);
    const created = await write("game_create", { game: { ...defaultGameFormValues, name: label } });
    const gameId = created.after.id;
    const game = await call("game_get", { gameId });
    await write("game_update", { gameId, version: game.version, game: { ...defaultGameFormValues, name: label, storageLocation: "Test" } });
    const guide = await call("guide_get", { gameId });
    await write("guide_save", { gameId, version: guide.version, guide: JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8")) });
    expect((await call("guide_get", { gameId })).guide).toBeTruthy();
    const nightCreated = await write("night_create", { night: { title: label, dates: [{ value: "2027-01-15T20:00:00Z" }], location: "", description: "" } });
    const nightId = nightCreated.after.id;
    const night = await call("night_get", { nightId });
    expect(night.value).not.toHaveProperty("shareCode");
    await write("night_set_recap", { nightId, version: night.version, recap: "Test de bilan" });
    const playerCreated = await write("player_add", { name: label });
    const playerId = playerCreated.after.id;
    const player = (await call("player_list")).items.find((item: { value: { id: string } }) => item.value.id === playerId);
    await write("player_rename", { playerId, version: player.version, name: `${label} 2` });
    await write("journal_create", { gameId, play: { playedAt: "2026-12-20T12:00:00Z", playersCount: "1", context: "SOLO" } });
    const scoreTool=(await client.listTools()).tools.find(t=>t.name==="scores_record_play");
    expect(scoreTool).toBeDefined();
    const publicSchema=scoreTool!.inputSchema.properties?.play as {properties?:Record<string,unknown>};
    expect(publicSchema.properties).not.toHaveProperty("liveDraftId");
    expect(publicSchema.properties).not.toHaveProperty("griottePartyId");
    for(const field of ["liveDraftId","griottePartyId"]){
      const before=await db.play.count({where:{gameId}});
      const rejected=await client.callTool({name:"scores_record_play",arguments:{requestId:randomUUID(),gameId,play:{playedAt:"2026-12-21T12:00:00Z",lines:[{name:`${label} 2`,score:"12"}],context:"SOLO",[field]:randomUUID()}}}).then(r=>r.isError===true,()=>true);
      expect(rejected).toBe(true);
      expect(await db.play.count({where:{gameId}})).toBe(before);
    }
    const scored = await write("scores_record_play", { gameId, play: { playedAt: "2026-12-21T12:00:00Z", lines: [{ name: `${label} 2`, score: "12" }], context: "SOLO" } });
    expect(await call("scores_get", { playId: scored.after.id })).toEqual([{ playerId, score: 12, won: true }]);
    expect((await call("journal_list", { gameId })).items).toHaveLength(2);
    const loanCreated = await write("loan_lend", { gameId, borrowerName: `${label} 2`, lentAt: new Date().toISOString() });
    const loanId = loanCreated.after.id;
    const loan = (await call("loan_list")).items.find((item: { value: { id: string } }) => item.value.id === loanId);
    await write("loan_return", { loanId, version: loan.version, note: "" });
    await write("wish_add", { title: label });
    await write("wish_add", { title: label.toLowerCase() });
    expect(await db.wish.count({ where: { title: label } })).toBe(1);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(13);
    expect(await db.loan.findUniqueOrThrow({ where: { id: loanId } })).toHaveProperty("returnedAt", expect.any(Date));
  } finally {
    await client.close();
    await db.mcpChange.deleteMany({ where: { grantId: grant.id } });
    await db.mcpGrant.delete({ where: { id: grant.id } });
    await db.night.deleteMany({ where: { ownerId: owner.id, title: label } });
    await db.game.deleteMany({ where: { name: label } });
    await db.player.deleteMany({ where: { name: { startsWith: label } } });
    await db.wish.deleteMany({ where: { userId: owner.id, title: label } });
    await db.$disconnect();
  }
});
