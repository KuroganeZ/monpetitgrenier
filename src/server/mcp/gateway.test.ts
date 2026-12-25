import { afterEach, expect, test, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const database = vi.hoisted(() => ({
  mcpGrant: { findFirst: vi.fn() },
  user: { count: vi.fn() },
  game: { findMany: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn() },
  mcpChange: { findUnique: vi.fn(), create: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: database }));
vi.mock("@/server/games", () => ({ setPersonalRating: vi.fn(), createGame: vi.fn(), linkExtensionToGame: vi.fn(), listTagsForBgg: vi.fn() }));
vi.mock("@/lib/bgg", () => ({ getGameDetails: vi.fn() }));

import { POST } from "@/app/api/mcp/route";
import { getGameDetails, type BggGameDetails } from "@/lib/bgg";
import { createGame, linkExtensionToGame, listTagsForBgg } from "@/server/games";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

test("transport MCP : désactivation, permissions et révocation", async () => {
  const url = new URL("http://localhost/api/mcp");
  const token = `mpg_${"a".repeat(43)}`;
  vi.stubEnv("MPG_MCP_ENABLED", "false");
  expect((await POST(new Request(url, { method: "POST" }))).status).toBe(404);
  vi.stubEnv("MPG_MCP_ENABLED", "true");
  expect((await POST(new Request(url, { method: "POST" }))).status).toBe(401);
  database.mcpGrant.findFirst.mockResolvedValue({ id: "grant", ownerId: "owner", scopes: ["library.read"] });
  database.user.count.mockResolvedValue(1);
  database.game.findMany.mockResolvedValue([{ id: "game", name: "Test" }]);

  const client = new Client({ name: "test", version: "1" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: async (input, init) => {
      const request = new Request(input, init);
      return request.method === "POST" ? POST(request) : new Response(null, { status: 405 });
    },
  });
  try {
    await client.connect(transport);
    const tools = await client.listTools();
    expect(tools.tools.map(tool => tool.name)).toEqual(["library_list", "library_get", "game_get", "game_focus_get", "game_focus_list"]);
    const result = await client.callTool({ name: "library_list", arguments: {} });
    expect(result.isError).not.toBe(true);
    expect(result.content).toEqual([{ type: "text", text: JSON.stringify({ items: [{ id: "game", name: "Test" }], next: null }) }]);
    database.mcpGrant.findFirst.mockResolvedValue(null);
    await expect(client.listTools()).rejects.toThrow();
  } finally {
    await client.close();
  }
});


const bggFixture: BggGameDetails = {
  bggId: 12345, name: "Test English", alternateNames: ["Test français"],
  yearPublished: 2026, isExpansion: false, usersRated: 100,
  bggRating: 7.83, bestPlayers: [3], description: "English description",
  imageUrl: "https://example.com/cover.jpg", thumbnailUrl: "https://example.com/thumb.jpg",
  minPlayers: 2, maxPlayers: 4, minPlayTime: 30, maxPlayTime: 60,
  minAge: 12, complexity: 3.74, publisher: "Publisher", designer: "Designer",
  categories: ["Fantasy"], mechanics: ["Worker Placement"],
};

test("import BGG via MCP : métadonnées, transaction, rejeu, doublons et révocation", async () => {
  vi.stubEnv("MPG_MCP_ENABLED", "true");
  const url = new URL("http://localhost/api/mcp");
  const token = `mpg_${"b".repeat(43)}`;
  const grant = { id: "grant", ownerId: "owner", scopes: ["library.read", "library.games.write"] };
  database.mcpGrant.findFirst.mockResolvedValue(grant);
  database.user.count.mockResolvedValue(1);
  let inTransaction = false;
  database.$transaction.mockImplementation(async (run: (tx: typeof database) => Promise<unknown>) => {
    inTransaction = true;
    try { return await run(database); } finally { inTransaction = false; }
  });
  const traces = new Map<string, Record<string, unknown>>();
  database.mcpChange.findUnique.mockImplementation(({ where }: { where: { grantId_requestId: { requestId: string } } }) => traces.get(where.grantId_requestId.requestId) ?? null);
  database.mcpChange.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => {
    expect(inTransaction).toBe(true);
    traces.set(String(data.requestId), data);
    return data;
  });
  let existingBgg = false;
  let existingName = false;
  const row = { id: "imported", name: "Test français", bggId: 12345, bggRating: 7.83, bestPlayers: [3], thumbnailUrl: bggFixture.thumbnailUrl, source: "BGG", personalNote: null, types: [{ id: "worker" }] };
  database.game.findUnique.mockImplementation(({ where }: { where: { id?: string; bggId?: number } }) => where.id === row.id ? row : existingBgg && where.bggId === 12345 ? { id: row.id } : null);
  database.game.findFirst.mockImplementation(() => existingName ? { id: "manual" } : null);
  vi.mocked(getGameDetails).mockImplementation(async id => {
    expect(inTransaction).toBe(false);
    expect(id).toBe(12345);
    return bggFixture;
  });
  vi.mocked(listTagsForBgg).mockResolvedValue([{ id: "worker", name: "Pose d’ouvriers", category: "MECHANIC" }]);
  vi.mocked(createGame).mockResolvedValue({ id: row.id });

  const client = new Client({ name: "test-import", version: "1" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: async (input, init) => {
      const request = new Request(input, init);
      return request.method === "POST" ? POST(request) : new Response(null, { status: 405 });
    },
  });
  const call = (args: Record<string, unknown>) => client.callTool({ name: "game_import_bgg", arguments: args });
  const args = { requestId: randomUUID(), source: "https://boardgamegeek.com/boardgame/12345/test", name: "Test français", description: "Description française" };
  try {
    await client.connect(transport);
    const tools = await client.listTools();
    expect(tools.tools.find(t => t.name === "game_import_bgg")?.annotations?.openWorldHint).toBe(true);
    const imported = await call(args);
    expect(imported.isError).not.toBe(true);
    expect(imported.content).toEqual([{ type: "text", text: JSON.stringify({ after: row, isExpansion: false }) }]);
    expect(createGame).toHaveBeenCalledWith(expect.objectContaining({
      name: "Test français", description: "Description française", minPlayers: 2, maxPlayers: 4,
      durationMin: 30, durationMax: 60, complexity: 3.7, minAge: 12, publisher: "Publisher", designer: "Designer",
      typeIds: ["worker"], rating: null, setupMinutes: null, explainMinutes: null,
    }), "owner", { bggId: 12345, bggRating: 7.83, bestPlayers: [3], thumbnailUrl: bggFixture.thumbnailUrl }, database);
    expect(traces.size).toBe(1);

    // Rejeu même en cas de panne BGG, sans autre trace ou écriture.
    vi.mocked(getGameDetails).mockRejectedValue(new Error("offline"));
    expect((await call(args)).content).toEqual(imported.content);
    expect(getGameDetails).toHaveBeenCalledTimes(1);
    expect((await call({ ...args, description: "Changement" })).isError).toBe(true);
    expect(getGameDetails).toHaveBeenCalledTimes(1);
    expect((await call({ ...args, requestId: randomUUID() })).isError).toBe(true);
    expect(traces.size).toBe(1);

    vi.mocked(getGameDetails).mockResolvedValue(bggFixture);
    existingBgg = true;
    expect((await call({ requestId: randomUUID(), source: "12345" })).isError).toBe(true);
    existingBgg = false;
    existingName = true;
    expect((await call({ requestId: randomUUID(), source: "12345" })).isError).toBe(true);
    existingName = false;
    vi.mocked(getGameDetails).mockResolvedValue(null);
    expect((await call({ requestId: randomUUID(), source: "12345" })).isError).toBe(true);

    const previousCalls = vi.mocked(getGameDetails).mock.calls.length;
    expect((await call({ requestId: randomUUID(), source: "https://other.example/boardgamegeek.com/boardgame/12345/test" })).isError).toBe(true);
    expect(getGameDetails).toHaveBeenCalledTimes(previousCalls);

    // La permission peut disparaître durant l'appel distant : aucun commit.
    vi.mocked(getGameDetails).mockImplementation(async () => {
      grant.scopes = ["library.read"];
      return bggFixture;
    });
    expect((await call({ requestId: randomUUID(), source: "12345" })).isError).toBe(true);
    expect((await client.listTools()).tools.some(t => t.name === "game_import_bgg")).toBe(false);
    expect(traces.size).toBe(1);
    expect(createGame).toHaveBeenCalledTimes(1);
  } finally {
    await client.close();
  }
});

test("import BGG avec parent explicite : extension, versions, rejeu et droits", async () => {
  vi.stubEnv("MPG_MCP_ENABLED", "true");
  const url = new URL("http://localhost/api/mcp");
  const grant = { id: "grant", ownerId: "owner", scopes: ["library.read", "library.games.write"] };
  database.mcpGrant.findFirst.mockResolvedValue(grant);
  database.user.count.mockResolvedValue(1);
  database.$transaction.mockImplementation(async (run: (tx: typeof database) => Promise<unknown>) => run(database));
  const traces = new Map<string, Record<string, unknown>>();
  database.mcpChange.findUnique.mockImplementation(({ where }: { where: { grantId_requestId: { requestId: string } } }) => traces.get(where.grantId_requestId.requestId) ?? null);
  database.mcpChange.create.mockImplementation(({ data }: { data: Record<string, unknown> }) => {
    traces.set(String(data.requestId), data);
    return data;
  });
  const parent = { id: "base", name: "Base", parentGameId: null, personalNote: null, types: [] };
  const extension = { id: "extension", name: "Expansion", parentGameId: null as string | null, personalNote: null, types: [] };
  database.game.findUnique.mockImplementation(({ where }: { where: { id?: string } }) =>
    where.id === parent.id ? parent : where.id === extension.id ? extension : null);
  database.game.findFirst.mockResolvedValue(null);
  vi.mocked(listTagsForBgg).mockResolvedValue([]);
  vi.mocked(createGame).mockResolvedValue({ id: extension.id });
  vi.mocked(linkExtensionToGame).mockImplementation(async (parentId) => {
    extension.parentGameId = parentId;
    return { ok: true };
  });
  vi.mocked(getGameDetails).mockResolvedValue(bggFixture);

  const client = new Client({ name: "test-import-extension", version: "1" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer mpg_${"c".repeat(43)}` } },
    fetch: async (input, init) => {
      const request = new Request(input, init);
      return request.method === "POST" ? POST(request) : new Response(null, { status: 405 });
    },
  });
  const call = (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
  try {
    await client.connect(transport);
    const tools = await client.listTools();
    expect(tools.tools.find(t => t.name === "game_link_extension")?.annotations?.readOnlyHint).toBe(false);
    const read = await call("game_get", { gameId: parent.id });
    const data = JSON.parse((read.content as { text: string }[])[0].text);
    const args = { requestId: randomUUID(), source: "12345", parent: { gameId: parent.id, version: data.version } };
    expect((await call("game_import_bgg", args)).isError).toBe(true);
    expect(createGame).not.toHaveBeenCalled();
    vi.mocked(getGameDetails).mockResolvedValue({ ...bggFixture, isExpansion: true });
    expect((await call("game_import_bgg", { ...args, requestId: randomUUID(), parent: { ...args.parent, version: "0".repeat(64) } })).isError).toBe(true);
    expect(createGame).not.toHaveBeenCalled();
    const result = await call("game_import_bgg", args);
    expect(result.isError).not.toBe(true);
    expect(linkExtensionToGame).toHaveBeenCalledWith(parent.id, extension.id, database, { refuseReparent: true });
    expect(JSON.parse((result.content as { text: string }[])[0].text)).toEqual({ after: extension, isExpansion: true });
    expect((await call("game_import_bgg", args)).content).toEqual(result.content);
    expect(createGame).toHaveBeenCalledTimes(1);
    expect(linkExtensionToGame).toHaveBeenCalledTimes(1);
    expect(traces.size).toBe(1);
    grant.scopes = ["library.read"];
    expect((await client.listTools()).tools.some(t => t.name === "game_link_extension" || t.name === "game_import_bgg")).toBe(false);
  } finally {
    await client.close();
  }
});