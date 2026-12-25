import { test, expect, type Browser } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:https";
import { request as httpRequest } from "node:http";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import allScopes from "../src/server/mcp/scopes.json";

// Qualification manuelle : exclusivement le realm Keycloak et la base jetables.
test.skip(process.env.MPG_MCP_OAUTH_PROVIDER_TEST !== "1", "Fournisseur OAuth de recette indépendant requis.");
const issuer = "https://localhost:58443/realms/mpg-oauth-test";
const resource = "https://localhost:58444/api/mcp";
const redirectUri = "https://localhost:58443/callback";
const clientId = "mpg-chatgpt-test";
const clientSecret = "mpg-client-test-secret";
const editorScopes = allScopes.filter(scope => !scope.startsWith("wishes."));
const clientAuth = "Basic " + Buffer.from(clientId + ":" + clientSecret).toString("base64");

async function authorize(browser: Browser, scopes: string) {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const state = randomUUID();
  const url = new URL(issuer + "/protocol/openid-connect/auth");
  url.search = new URLSearchParams({ client_id: clientId, response_type: "code", redirect_uri: redirectUri,
    scope: scopes, resource, code_challenge: challenge, code_challenge_method: "S256", state }).toString();
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    await context.route(redirectUri + "**", route => route.fulfill({ contentType: "text/plain", body: "OAuth test" }));
    const page = await context.newPage();
    await page.goto(url.toString());
    await page.locator("#username").fill("test-owner");
    await page.locator("#password").fill("test-password-only-123");
    await page.locator("#kc-login").click();
    await page.waitForURL(u => u.pathname.includes("/login-actions/consent") || u.pathname.includes("/login-actions/required-action") || u.href.startsWith(redirectUri), { timeout: 15000 });
    if (!page.url().startsWith(redirectUri)) {
      await page.locator("#kc-accept, input[name='accept'], button[name='accept'], #kc-login").first().click();
      await page.waitForURL(u => u.href.startsWith(redirectUri));
    }
    const callback = new URL(page.url());
    expect(callback.searchParams.get("state")).toBe(state);
    const code = callback.searchParams.get("code");
    expect(code).toBeTruthy();
    return { code: code!, verifier };
  } finally { await context.close(); }
}
async function tokenRequest(params: Record<string, string>) {
  return fetch(issuer + "/protocol/openid-connect/token", {
    method: "POST",
    headers: { Authorization: clientAuth, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params),
  });
}
async function exchange(browser: Browser, scopes: string) {
  const { code, verifier } = await authorize(browser, scopes);
  const response = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri,
    code_verifier: verifier, resource });
  expect(response.status).toBe(200);
  return await response.json() as { access_token: string; refresh_token?: string; scope: string };
}
test("OAuth réel : discovery, consentement, PKCE, portée, lecture/écriture et révocation", async ({ browser }) => {
  test.setTimeout(300000);
  expect(process.env.E2E_DATABASE_URL).toContain("@127.0.0.1:55449/");
  const proxy = createServer({ pfx: readFileSync(process.env.MPG_MCP_TEST_PFX!), passphrase: "testonlypassword" }, (req, res) => {
    const upstream = httpRequest({ hostname: "127.0.0.1", port: 58446, path: req.url, method: req.method,
      headers: { ...req.headers, host: "localhost:58446" } }, response => {
        res.writeHead(response.statusCode!, response.headers);
        response.pipe(res);
    });
    upstream.on("error", () => { res.writeHead(502); res.end(); });
    req.pipe(upstream);
  });
  await new Promise<void>((resolve, reject) => {
    proxy.once("error", reject);
    proxy.listen(58444, "127.0.0.1", resolve);
  });
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  let grantId: string | undefined;
  let gameId: string | undefined;
  const clients: Client[] = [];
  try {
    const response = await fetch(resource, { method: "POST" });
    expect(response.status).toBe(401);
    const metaUrl = response.headers.get("WWW-Authenticate")?.match(/resource_metadata="([^"]+)"/)?.[1];
    expect(metaUrl).toBe("https://localhost:58444/.well-known/oauth-protected-resource/api/mcp");
    const metadata = await (await fetch(metaUrl!)).json();
    expect(metadata.resource).toBe(resource);
    expect(metadata.authorization_servers).toEqual([issuer]);
    const discovery = await (await fetch(issuer + "/.well-known/openid-configuration")).json();
    expect(discovery.issuer).toBe(issuer);
    expect(discovery.code_challenge_methods_supported).toContain("S256");
    const bad = await authorize(browser, "openid library.read");
    const badExchange = await tokenRequest({ grant_type: "authorization_code", code: bad.code,
      redirect_uri: redirectUri, code_verifier: randomBytes(32).toString("base64url"), resource });
    expect(badExchange.status).toBe(400);
    const wrongTarget = await authorize(browser, "openid library.read");
    const wrongExchange = await tokenRequest({ grant_type: "authorization_code", code: wrongTarget.code,
      redirect_uri: redirectUri, code_verifier: wrongTarget.verifier, resource: "https://wrong.example/api/mcp" });
    expect(wrongExchange.status).toBe(400);
    const readToken = await exchange(browser, "openid library.read");
    expect((await fetch(resource, { method: "POST", headers: { Authorization: "Bearer " + readToken.access_token } })).status).toBe(401);
    const owner = await db.user.findUniqueOrThrow({ where: { email: "e2e@example.com" } });
    const oauthSubjectKey = createHash("sha256").update(JSON.stringify([issuer, resource, "f4db2303-1d00-4ca4-b125-b286aa78ee32", clientId])).digest("hex");
    const grant = await db.mcpGrant.create({ data: { ownerId: owner.id, label: "OAuth recette", tokenHash: randomBytes(32).toString("hex"),
      oauthSubjectKey, scopes: editorScopes, expiresAt: new Date(Date.now() + 600000) } });
    grantId = grant.id;
    const game = await db.game.create({ data: { name: "OAuth test", slug: randomUUID(), minPlayers: 1, maxPlayers: 4 } });
    gameId = game.id;
    async function connect(token: string) {
      const client = new Client({ name: "oauth-provider-test", version: "1" });
      clients.push(client);
      await client.connect(new StreamableHTTPClientTransport(new URL(resource), { requestInit: { headers: { Authorization: "Bearer " + token } } }));
      return client;
    }
    const reader = await connect(readToken.access_token);
    expect((await reader.listTools()).tools.map(t => t.name)).toEqual(["library_list", "library_get", "game_get", "game_focus_get", "game_focus_list"]);

    // Arrêt réel du fournisseur isolé, sans supprimer son stockage PostgreSQL.
    // Ne jamais prendre pour cible un conteneur de production.
    const container = process.env.MPG_MCP_TEST_KEYCLOAK_CONTAINER ?? "";
    expect(container).toMatch(/^mpg-oauth-keycloak-[a-f0-9]{8}$/);
    const label = execFileSync("docker", ["inspect", "--format", '{{index .Config.Labels "mpg.oauth.recipe"}}', container], { encoding: "utf8", timeout: 10000 }).trim();
    expect(label).toBe(container.slice(-8));
    expect(readToken.refresh_token).toBeTruthy();
    execFileSync("docker", ["stop", container], { timeout: 30000 });
    try {
      const unavailable = await fetch(resource, { method: "POST", headers: { Authorization: "Bearer " + readToken.access_token } });
      expect(unavailable.status).toBe(503);
      expect(unavailable.headers.has("WWW-Authenticate")).toBe(false);
      expect(unavailable.headers.get("Retry-After")).toBe("60");
      expect(await db.mcpChange.count({ where: { grantId } })).toBe(0);
    } finally {
      execFileSync("docker", ["start", container], { timeout: 30000 });
    }
    await expect.poll(async () => {
      try { return (await fetch(issuer + "/.well-known/openid-configuration", { signal: AbortSignal.timeout(3000) })).status; }
      catch { return 0; }
    }, { timeout: 120000, intervals: [1000, 2000, 3000] }).toBe(200);
    // Pas de nouveau consentement : la session et le refresh token antérieurs à
    // l'arrêt doivent permettre de récupérer un access token de même portée.
    const afterRestart = await tokenRequest({ grant_type: "refresh_token", refresh_token: readToken.refresh_token!, resource });
    expect(afterRestart.status).toBe(200);
    const recoveredToken = await afterRestart.json() as { access_token: string; scope: string };
    const recoveredReader = await connect(recoveredToken.access_token);
    expect((await recoveredReader.listTools()).tools.map(t => t.name)).toEqual(["library_list", "library_get", "game_get", "game_focus_get", "game_focus_list"]);
    expect((await recoveredReader.callTool({ name: "library_list", arguments: {} })).isError).not.toBe(true);

    const forbiddenWrite = await recoveredReader.callTool({ name: "library_set_rating", arguments: { gameId: game.id, rating: 7, version: "0".repeat(64), requestId: randomUUID() } });
    expect(forbiddenWrite.isError).toBe(true);
    const rwToken = await exchange(browser, "openid library.read library.rating.write");
    const writer = await connect(rwToken.access_token);
    expect((await writer.listTools()).tools.map(t => t.name)).toContain("library_set_rating");
    const read = async () => {
      const result = await writer.callTool({ name: "library_get", arguments: { gameId: game.id } });
      expect(result.isError).not.toBe(true);
      const content = result.content as { type: "text"; text: string }[];
      return JSON.parse(content[0].text);
    };
    const initial = await read();
    const args = { gameId: game.id, rating: 7, version: initial.version, requestId: randomUUID() };
    expect((await writer.callTool({ name: "library_set_rating", arguments: args })).isError).not.toBe(true);
    expect((await read()).rating).toBe(7);
    expect(await db.mcpChange.count({ where: { grantId } })).toBe(1);
    // Consentement complet sur les seuls domaines retenus pour Michel.
    const editorToken = await exchange(browser, "openid " + editorScopes.join(" "));
    const editor = await connect(editorToken.access_token);
    const editorTools = (await editor.listTools()).tools.map(t => t.name);
    for (const name of ["library_list", "library_set_rating", "game_create", "game_import_bgg", "game_link_extension", "game_update",
      "guide_get", "guide_save", "night_list", "night_create", "night_set_recap",
      "journal_list", "journal_create", "scores_get", "scores_record_play",
      "player_list", "player_add", "player_rename", "loan_list", "loan_lend", "loan_return"]) {
      expect(editorTools).toContain(name);
    }
    expect(editorTools.some(name => name.startsWith("wish_"))).toBe(false);
    expect(editorTools.some(name => name.includes("delete") || name.includes("admin"))).toBe(false);
    expect(rwToken.refresh_token).toBeTruthy();
    expect((await fetch(resource, { method: "POST", headers: { Authorization: "Bearer " + rwToken.refresh_token } })).status).toBe(401);
    await db.mcpGrant.update({ where: { id: grantId }, data: { revokedAt: new Date() } });
    await expect(writer.listTools()).rejects.toThrow();
    await expect(editor.listTools()).rejects.toThrow();
    const refresh = await tokenRequest({ grant_type: "refresh_token", refresh_token: rwToken.refresh_token!, resource });
    expect(refresh.status).toBe(200);
    const newToken = await refresh.json();
    expect((await fetch(resource, { method: "POST", headers: { Authorization: "Bearer " + newToken.access_token } })).status).toBe(401);
  } finally {
    for (const client of clients) await client.close().catch(() => undefined);
    if (grantId) { await db.mcpChange.deleteMany({ where: { grantId } }); await db.mcpGrant.delete({ where: { id: grantId } }); }
    if (gameId) await db.game.delete({ where: { id: gameId } });
    await db.$disconnect();
    await new Promise<void>(resolve => proxy.close(() => resolve()));
  }
});
