import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { E2E_OWNER } from "./global-setup";

test("MCP : intentions privées, permissions, rejeu, version et cumul", async () => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const game = await db.game.create({ data: {
    name: "Focus MCP", slug: randomUUID(), minPlayers: 1, maxPlayers: 4,
    personalNote: { create: { userId: owner.id, rating: 8, comment: "Intact" } },
  } });
  const token = `mpg_${randomBytes(32).toString("base64url")}`;
  const grant = await db.mcpGrant.create({ data: {
    ownerId: owner.id, label: "Focus test", tokenHash: createHash("sha256").update(token).digest("hex"),
    scopes: ["library.read", "library.games.write"], expiresAt: new Date(Date.now() + 600000),
  } });
  const client = new Client({ name: "test-focus", version: "1" });
  const transport = new StreamableHTTPClientTransport(new URL("http://localhost:3100/api/mcp"), { requestInit: { headers: { Authorization: `Bearer ${token}` } } });
  const call = (name: string, args: Record<string, unknown> = {}) => client.callTool({ name, arguments: args });
  const read = async () => {
    const result = await call("game_focus_get", { gameId: game.id });
    expect(result.isError).not.toBe(true);
    return JSON.parse((result.content as { type: "text"; text: string }[])[0].text);
  };
  try {
    await client.connect(transport);
    const initial = await read();
    expect(initial.value).toEqual({ play: false, learn: false });
    const args = { gameId: game.id, intent: "play", active: true, version: initial.version, requestId: randomUUID() };
    expect((await call("game_focus_set", args)).isError).not.toBe(true);
    expect((await call("game_focus_set", args)).isError).not.toBe(true);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(1);
    expect((await call("game_focus_set", { ...args, active: false, requestId: randomUUID() })).isError).toBe(true);
    expect((await call("game_focus_set", { ...args, intent: "learn", active: true, version: (await read()).version, requestId: randomUUID() })).isError).not.toBe(true);
    expect((await read()).value).toEqual({ play: true, learn: true });
    const list = await call("game_focus_list");
    expect(list.isError).not.toBe(true);
    const payload = JSON.parse((list.content as { type: "text"; text: string }[])[0].text);
    expect(payload.items.find((item: { gameId: string }) => item.gameId === game.id)).toMatchObject({ value: { play: true, learn: true } });
    expect(await db.personalGameNote.findUnique({ where: { gameId: game.id } })).toMatchObject({ rating: 8, comment: "Intact" });
    await db.mcpGrant.update({ where: { id: grant.id }, data: { scopes: ["library.read"] } });
    expect((await client.listTools()).tools.some(tool => tool.name === "game_focus_set")).toBe(false);
    expect((await call("game_focus_set", { ...args, version: (await read()).version, requestId: randomUUID() })).isError).toBe(true);
    expect((await read()).value).toEqual({ play: true, learn: true });
  } finally {
    await client.close();
    await db.mcpChange.deleteMany({ where: { grantId: grant.id } });
    await db.mcpGrant.delete({ where: { id: grant.id } });
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
