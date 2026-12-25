import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import type { RequestOptions } from "node:https";
const proxyMocks = vi.hoisted(() => ({ request: vi.fn(), lookup: vi.fn() }));
vi.mock("node:https", async importOriginal => ({ ...await importOriginal<typeof import("node:https")>(), request: proxyMocks.request }));
vi.mock("node:dns", async importOriginal => ({ ...await importOriginal<typeof import("node:dns")>(), lookup: proxyMocks.lookup }));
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
import { authenticateOAuth, oauthConfig, OAuthUnavailableError } from "./oauth";
import { POST, GET } from "@/app/api/mcp/route";
import { GET as metadata } from "@/app/.well-known/oauth-protected-resource/api/mcp/route";
const issuer = "https://identity.example/realms/mpg";
const resource = "https://mpg.example/api/mcp";
const url = new URL(resource);
const introspection = issuer + "/protocol/openid-connect/token/introspect";
const token = "opaque-access-token-fictif";
const key = createHash("sha256").update(JSON.stringify([issuer, resource, "subject-fictif", "chatgpt-test"])).digest("hex");
const grant = { id: "grant", ownerId: "owner", tokenHash: "hash", scopes: ["library.read", "library.rating.write"], oauthSubjectKey: key };
function claims(overrides: Record<string, unknown> = {}) {
  return {
    active: true, iss: issuer, sub: "subject-fictif", exp: Math.floor(Date.now() / 1000) + 60,
    aud: [resource], token_type: "Bearer", typ: "Bearer", scope: "library.read", client_id: "chatgpt-test", ...overrides,
  };
}
const fakeProvider = vi.fn();
function introspect(overrides: Record<string, unknown> = {}) {
  fakeProvider.mockImplementation(() => Promise.resolve(Response.json(claims(overrides))));
}
beforeEach(() => {
  vi.stubEnv("MPG_MCP_ENABLED", "true");
  vi.stubEnv("MPG_MCP_OAUTH_ENABLED", "true");
  vi.stubEnv("MPG_MCP_OPERATOR_TOKENS_ENABLED", "false");
  vi.stubEnv("MPG_MCP_OAUTH_ISSUER", issuer);
  vi.stubEnv("MPG_MCP_OAUTH_SCOPES", "");
  vi.stubEnv("MPG_MCP_OAUTH_RESOURCE", resource);
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_URL", introspection);
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST", "");
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_CLIENT_ID", "resource-test");
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_CLIENT_SECRET", "test-secret");
  vi.stubGlobal("fetch", fakeProvider);
  database.mcpGrant.findFirst.mockImplementation(async ({ where }) => where.oauthSubjectKey === key ? grant : null);
  database.user.count.mockResolvedValue(1);
  database.game.findMany.mockResolvedValue([{ id: "game1", name: "Jeu fictif" }]);
  introspect();
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); });
test("découverte OAuth, challenge HTTP et refus des anciens jetons par défaut", async () => {
  const response = metadata();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ resource, authorization_servers: [issuer], bearer_methods_supported: ["header"] });
  for (const handler of [GET, POST]) {
    const challenge = await handler(new Request(url));
    expect(challenge.status).toBe(401);
    expect(challenge.headers.get("WWW-Authenticate")).toContain('resource_metadata="https://mpg.example/.well-known/oauth-protected-resource/api/mcp"');
  }
  expect((await POST(new Request(url, { method: "POST", headers: { Authorization: "Bearer mpg_" + "a".repeat(43) } }))).status).toBe(401);
  expect(fakeProvider).not.toHaveBeenCalled();
  vi.stubEnv("MPG_MCP_OAUTH_ISSUER", "http://identity.example");
  expect(oauthConfig()).toBeNull();
  expect(metadata().status).toBe(404);
});
test.each([
  { active: false }, { iss: "https://other.example" }, { sub: "autre" }, { sub: "" },
  { client_id: "autre-client" }, { azp: "autre-client" },
  { aud: "https://other.example/api/mcp" }, { exp: 1 }, { exp: "123" },
  { nbf: 9999999999 }, { token_type: "Refresh" }, { typ: "Refresh" }, { scope: "openid" },
])("refuse les claims invalides %j", async override => {
  introspect(override);
  expect(await authenticateOAuth(token)).toBeNull();
});
test("croise les scopes et ne met pas en cache les jetons", async () => {
  expect((await authenticateOAuth(token))?.scopes).toEqual(["library.read"]);
  expect(fakeProvider).toHaveBeenCalledWith(introspection, expect.objectContaining({ method: "POST", redirect: "error", cache: "no-store" }));
  const call = fakeProvider.mock.calls[0][1] as RequestInit;
  expect(call.body?.toString()).toContain("token_type_hint=access_token");
  expect((call.headers as Record<string, string>).Authorization).toBe("Basic " + Buffer.from("resource-test:test-secret").toString("base64"));
  introspect({ scope: "library.read library.rating.write wishes.write" });
  expect((await authenticateOAuth(token))?.scopes).toEqual(["library.read", "library.rating.write"]);
  database.mcpGrant.findFirst.mockResolvedValue(null);
  expect(await authenticateOAuth(token)).toBeNull();
  expect(fakeProvider).toHaveBeenCalledTimes(3);
  fakeProvider.mockRejectedValue(new Error("provider unavailable"));
  await expect(authenticateOAuth(token)).rejects.toBeInstanceOf(OAuthUnavailableError);
});
test("un jeton OAuth autorisé découvre uniquement les outils permis, avec les métadonnées par outil", async () => {
  const client = new Client({ name: "oauth-test", version: "1" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: "Bearer " + token } },
    fetch: async (input, init) => {
      const request = new Request(input, init);
      return request.method === "POST" ? POST(request) : new Response(null, { status: 405 });
    },
  });
  try {
    await client.connect(transport);
    const tools = (await client.listTools()).tools;
    expect(tools.map(tool => tool.name)).toEqual(["library_list", "library_get", "game_get", "game_focus_get", "game_focus_list"]);
    expect(tools.every(tool => JSON.stringify(tool._meta?.securitySchemes) === JSON.stringify([{ type: "oauth2", scopes: ["library.read"] }]))).toBe(true);
    expect((await client.callTool({ name: "library_list", arguments: {} })).isError).not.toBe(true);
    introspect({ active: false });
    await expect(client.listTools()).rejects.toThrow();
  } finally { await client.close(); }
});
test("refuse une base multi-propriétaire et l'absence de consentement métier", async () => {
  database.user.count.mockResolvedValue(2);
  expect(await authenticateOAuth(token)).toBeNull();
  database.user.count.mockResolvedValue(1);
  database.mcpGrant.findFirst.mockResolvedValue(null);
  expect(await authenticateOAuth(token)).toBeNull();
});


test("refuse les requêtes volumineuses avant introspection et borne les appels au fournisseur", async () => {
  const request = (length?: string) => new Request(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, ...(length ? { "Content-Length": length } : {}) },
    body: "{}",
  });
  expect((await POST(request("1048577"))).status).toBe(413);
  expect(fakeProvider).not.toHaveBeenCalled();
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  fakeProvider.mockImplementation(async () => { await gate; return Response.json(claims({ active: false })); });
  const queued = Array.from({ length: 8 }, () => POST(request()));
  try {
    const overflow = await POST(request());
    expect(overflow.status).toBe(429);
    expect(overflow.headers.get("Retry-After")).toBe("1");
    expect(fakeProvider).toHaveBeenCalledTimes(8);
  } finally { release(); await Promise.all(queued); }
  introspect({ active: false });
  expect((await POST(request())).status).toBe(401);
});

test("le périmètre de déploiement borne aussi les scopes accordés", async () => {
  vi.stubEnv("MPG_MCP_OAUTH_SCOPES", "library.read");
  expect(await metadata().json()).toMatchObject({ scopes_supported: ["library.read"] });
  introspect({ scope: "library.read library.rating.write" });
  expect((await authenticateOAuth(token))?.scopes).toEqual(["library.read"]);
  vi.stubEnv("MPG_MCP_OAUTH_SCOPES", "library.read unknown.write");
  expect(oauthConfig()).toBeNull();
  expect(metadata().status).toBe(404);
  await expect(authenticateOAuth(token)).rejects.toBeInstanceOf(OAuthUnavailableError);
});

function libraryRequest() {
  return new Request(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-03-26",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "library_list", arguments: {} } }),
  });
}

test.each([401, 403, 429, 500, 502, 503])("une indisponibilité HTTP %i du fournisseur n'invalide pas le jeton", async status => {
  fakeProvider.mockResolvedValue(new Response(null, { status }));
  const response = await POST(libraryRequest());
  expect(response.status).toBe(503);
  expect(response.headers.has("WWW-Authenticate")).toBe(false);
  expect(response.headers.get("Retry-After")).toBe("60");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(database.mcpGrant.findFirst).not.toHaveBeenCalled();
  expect(database.game.findMany).not.toHaveBeenCalled();
});

test.each([
  () => Promise.reject(new Error("network unavailable")),
  () => Promise.reject(new DOMException("timeout", "TimeoutError")),
  () => Promise.resolve(new Response("not JSON", { status: 200 })),
  () => Promise.resolve(Response.json({})),
])("panne ou réponse illisible : refus temporaire sans challenge", async failure => {
  fakeProvider.mockImplementation(failure);
  const response = await POST(libraryRequest());
  expect(response.status).toBe(503);
  expect(response.headers.has("WWW-Authenticate")).toBe(false);
  expect(database.game.findMany).not.toHaveBeenCalled();
});

test("l'indisponibilité de la base ne prouve pas une révocation", async () => {
  database.mcpGrant.findFirst.mockRejectedValueOnce(new Error("db unavailable"));
  const response = await POST(libraryRequest());
  expect(response.status).toBe(503);
  expect(response.headers.has("WWW-Authenticate")).toBe(false);
  expect(database.game.findMany).not.toHaveBeenCalled();
});

test("le même jeton fonctionne après reprise du fournisseur, puis est refusé si révoqué", async () => {
  fakeProvider.mockRejectedValueOnce(new Error("provider unavailable"));
  expect((await POST(libraryRequest())).status).toBe(503);
  expect(database.game.findMany).not.toHaveBeenCalled();
  introspect();
  const recovered = await POST(libraryRequest());
  expect(recovered.status).toBe(200);
  expect((await recovered.json()).result.isError).not.toBe(true);
  expect(database.game.findMany).toHaveBeenCalledTimes(1);
  introspect({ active: false });
  const revoked = await POST(libraryRequest());
  expect(revoked.status).toBe(401);
  expect(revoked.headers.get("WWW-Authenticate")).toContain('error="invalid_token"');
  expect(database.game.findMany).toHaveBeenCalledTimes(1);
});

test("le proxy est résolu par son nom à chaque appel sans changer identité TLS ni origine HTTPS", async () => {
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST", "budgetduo-caddy");
  let nextAddress = "172.20.0.5";
  proxyMocks.lookup.mockImplementation((_host, _options, callback) => callback(null, nextAddress, 4));
  const addresses: unknown[] = [];
  proxyMocks.request.mockImplementation((target: URL, options: RequestOptions, receive) => {
    expect(target.href).toBe(introspection);
    expect(options.servername).toBe(new URL(issuer).hostname);
    expect(options.rejectUnauthorized).toBe(true);
    expect(options.agent).toBe(false);
    expect(options.headers).toMatchObject({ Authorization: "Basic " + Buffer.from("resource-test:test-secret").toString("base64") });
    expect(options.lookup).toBeTypeOf("function");
    options.lookup!(target.hostname, { family: 4 }, (err, address) => {
      expect(err).toBeNull();
      addresses.push(address);
    });
    return Object.assign(new EventEmitter(), { end: (body: string) => {
      expect(new URLSearchParams(body).get("token")).toBe(token);
      const response = Object.assign(Readable.from([Buffer.from(JSON.stringify(claims()))]), { statusCode: 200 });
      receive(response);
    } });
  });
  expect((await authenticateOAuth(token))?.scopes).toEqual(["library.read"]);
  nextAddress = "172.20.0.3";
  expect((await authenticateOAuth(token))?.scopes).toEqual(["library.read"]);
  expect(addresses).toEqual(["172.20.0.5", "172.20.0.3"]);
  expect(proxyMocks.lookup.mock.calls.map(call => call[0])).toEqual(["budgetduo-caddy", "budgetduo-caddy"]);
  expect(fakeProvider).not.toHaveBeenCalled();
});

test.each(["https://proxy.example", "proxy.example:443", "user@proxy", "proxy/name"])("rejette un nom de connexion proxy invalide %s", async host => {
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST", host);
  expect(oauthConfig()).toBeNull();
  const response = await POST(libraryRequest());
  expect(response.status).toBe(503);
  expect(proxyMocks.request).not.toHaveBeenCalled();
});

test("panne du proxy interne : 503 et aucun repli sur la route publique", async () => {
  vi.stubEnv("MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST", "budgetduo-caddy");
  proxyMocks.request.mockImplementation(() => {
    const req = new EventEmitter();
    return Object.assign(req, { end: () => req.emit("error", new Error("unavailable")) });
  });
  const result = await POST(libraryRequest());
  expect(result.status).toBe(503);
  expect(result.headers.has("WWW-Authenticate")).toBe(false);
  expect(fakeProvider).not.toHaveBeenCalled();
  expect(database.game.findMany).not.toHaveBeenCalled();
});
