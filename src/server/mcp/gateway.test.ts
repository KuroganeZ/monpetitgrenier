import { afterEach, expect, test, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const database = vi.hoisted(() => ({
  mcpGrant: { findFirst: vi.fn() },
  user: { count: vi.fn() },
  game: { findMany: vi.fn() },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: database }));
vi.mock("@/server/games", () => ({ setPersonalRating: vi.fn() }));

import { POST } from "@/app/api/mcp/route";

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
    expect(tools.tools.map(tool => tool.name)).toEqual(["library_list", "library_get", "game_get"]);
    const result = await client.callTool({ name: "library_list", arguments: {} });
    expect(result.isError).not.toBe(true);
    expect(result.content).toEqual([{ type: "text", text: JSON.stringify({ items: [{ id: "game", name: "Test" }], next: null }) }]);
    database.mcpGrant.findFirst.mockResolvedValue(null);
    await expect(client.listTools()).rejects.toThrow();
  } finally {
    await client.close();
  }
});
