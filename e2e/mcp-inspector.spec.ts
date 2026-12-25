import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import path from "node:path";

const runFile = promisify(execFile);

// Test d'interopérabilité explicite : le client MCP Inspector est téléchargé
// via npm et tourne dans un processus indépendant du SDK de l'application.
test.skip(process.env.MPG_MCP_INSPECTOR_TEST !== "1", "Test manuel avec MCP Inspector");

test("MCP Inspector : permissions, lecture, écriture, rejeu et révocation", async ({}, testInfo) => {
  test.setTimeout(180_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: "e2e@example.com" } });
  const game = await db.game.create({ data: { name: "MCP Inspector test", slug: randomUUID(), minPlayers: 1, maxPlayers: 4 } });
  const token = `mpg_${randomBytes(32).toString("base64url")}`;
  const grant = await db.mcpGrant.create({ data: {
    ownerId: owner.id, label: "MCP Inspector test", tokenHash: createHash("sha256").update(token).digest("hex"),
    scopes: ["library.read", "library.rating.write"], expiresAt: new Date(Date.now() + 600000),
  } });
  const readToken = `mpg_${randomBytes(32).toString("base64url")}`;
  const readGrant = await db.mcpGrant.create({ data: {
    ownerId: owner.id, label: "MCP Inspector lecture", tokenHash: createHash("sha256").update(readToken).digest("hex"),
    scopes: ["library.read"], expiresAt: new Date(Date.now() + 600000),
  } });

  // npm_execpath vient de npm/npx ; le chemin de secours correspond à Node Windows.
  const npx = process.env.npm_execpath
    ? path.join(path.dirname(process.env.npm_execpath), "npx-cli.js")
    : path.join(path.dirname(process.execPath), "node_modules/npm/bin/npx-cli.js");
  const inspector = async (method: string, extra: string[] = [], credential = token) => {
    try {
      const { stdout } = await runFile(process.execPath, [
        npx, "--yes", "--package=node@24.22.1", "--package=@modelcontextprotocol/inspector@2.20.0", "--",
        "mcp-inspector", "--cli", "http://localhost:3100/api/mcp", "--transport", "http",
        "--protocol-era", "auto", "--header", `Authorization: Bearer ${credential}`,
        "--stored-auth-only", "--format", "json", "--quiet", "--method", method, ...extra,
      ], { timeout: 90_000, maxBuffer: 2 * 1024 * 1024, env: { ...process.env, MCP_STORAGE_DIR: testInfo.outputPath("inspector-auth") } });
      return JSON.parse(stdout);
    } catch (error) {
      // execFile peut inclure les arguments et donc le jeton dans son message.
      const failure = error as { code?: string | number; stderr?: string };
      throw new Error(`Inspector (${failure.code ?? "erreur"}): ${(failure.stderr ?? "sortie JSON invalide").replaceAll(credential, "[redacted]").slice(-2000)}`);
    }
  };
  const call = async (name: string, args: Record<string, unknown>) => {
    const response = await inspector("tools/call", ["--tool-name", name, "--tool-args-json", JSON.stringify(args)]);
    const result = response.result ?? response;
    expect(result.isError).not.toBe(true);
    return JSON.parse(result.content[0].text);
  };

  try {
    const response = await inspector("tools/list");
    const tools = response.result?.tools ?? response.tools;
    expect(tools.map((tool: { name: string }) => tool.name).sort()).toEqual(["game_focus_get", "game_focus_list", "game_get", "library_get", "library_list", "library_set_rating"]);
    const readOnlyResponse = await inspector("tools/list", [], readToken);
    const readOnlyTools = readOnlyResponse.result?.tools ?? readOnlyResponse.tools;
    expect(readOnlyTools.map((tool: { name: string }) => tool.name).sort()).toEqual(["game_focus_get", "game_focus_list", "game_get", "library_get", "library_list"]);
    const initial = await call("library_get", { gameId: game.id });
    expect(initial.rating).toBeNull();
    const input = { gameId: game.id, rating: 7, version: initial.version, requestId: randomUUID() };
    await call("library_set_rating", input);
    await expect(inspector("tools/call", ["--tool-name", "library_set_rating", "--tool-args-json", JSON.stringify(input)], readToken)).rejects.toThrow();
    expect((await call("library_get", { gameId: game.id })).rating).toBe(7);
    await call("library_set_rating", input);
    expect(await db.mcpChange.count({ where: { grantId: grant.id } })).toBe(1);
    expect((await db.personalGameNote.findUniqueOrThrow({ where: { gameId: game.id } })).rating).toBe(7);
    await db.mcpGrant.update({ where: { id: grant.id }, data: { revokedAt: new Date() } });
    await expect(inspector("tools/list")).rejects.toThrow(/401|auth_required|Unauthorized/i);
    await db.mcpGrant.update({ where: { id: readGrant.id }, data: { expiresAt: new Date(0) } });
    await expect(inspector("tools/list", [], readToken)).rejects.toThrow(/401|auth_required|Unauthorized/i);
  } finally {
    await db.mcpChange.deleteMany({ where: { grantId: { in: [grant.id, readGrant.id] } } });
    await db.mcpGrant.delete({ where: { id: grant.id } });
    await db.mcpGrant.delete({ where: { id: readGrant.id } });
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
