import "server-only";
import { createHash } from "node:crypto";
import { lookup } from "node:dns";
import { request as httpsRequest } from "node:https";
import { db } from "@/lib/db";
import scopeNames from "./scopes.json";

/** Le fournisseur OAuth signe/valide les jetons. MPG ne fabrique pas de jeton OAuth. */
export function oauthConfig() {
  if (process.env.MPG_MCP_OAUTH_ENABLED !== "true") return null;
  const issuer = process.env.MPG_MCP_OAUTH_ISSUER;
  const resource = process.env.MPG_MCP_OAUTH_RESOURCE;
  const introspection = process.env.MPG_MCP_OAUTH_INTROSPECTION_URL;
  const clientId = process.env.MPG_MCP_OAUTH_INTROSPECTION_CLIENT_ID;
  const secret = process.env.MPG_MCP_OAUTH_INTROSPECTION_CLIENT_SECRET;
  const connectHost = process.env.MPG_MCP_OAUTH_INTROSPECTION_CONNECT_HOST?.trim() || null;
  // Réglage de déploiement uniquement, jamais issu d'une requête ou d'un jeton.
  if (connectHost && (connectHost.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(connectHost))) return null;
  if (!issuer || !resource || !introspection || !clientId || !secret) return null;
  // Le déploiement peut réduire les scopes annoncés et réellement utilisables.
  const scopesSetting = process.env.MPG_MCP_OAUTH_SCOPES?.trim();
  const allowedScopes = scopesSetting ? [...new Set(scopesSetting.split(/[\s,]+/))] : scopeNames;
  if (!allowedScopes.length || allowedScopes.some(scope => !scopeNames.includes(scope))) return null;
  try {
    const urls = [issuer, resource, introspection].map(value => new URL(value));
    if (urls.some(url => url.protocol !== "https:" || url.username || url.password || url.search || url.hash)) return null;
    if (urls[1].pathname !== "/api/mcp" || urls[0].origin !== urls[2].origin) return null;
    if (urls[1].href !== resource) return null;
    return {
      issuer, resource, introspection, clientId, secret, allowedScopes, connectHost,
      metadataUrl: urls[1].origin + "/.well-known/oauth-protected-resource/api/mcp",
    };
  } catch {
    return null;
  }
}

export function oauthMetadata() {
  const config = oauthConfig();
  if (process.env.MPG_MCP_ENABLED !== "true" || !config) {
    return new Response(null, { status: 404 });
  }
  return Response.json({
    resource: config.resource,
    resource_name: "Mon Petit Grenier",
    authorization_servers: [config.issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: config.allowedScopes,
  }, { headers: { "Cache-Control": "no-store" } });
}

export function oauthChallenge(hasToken: boolean) {
  const config = oauthConfig();
  const header = config
    ? 'Bearer resource_metadata="' + config.metadataUrl + '"' + (hasToken ? ', error="invalid_token"' : "")
    : "Bearer";
  return new Response(null, { status: 401, headers: { "WWW-Authenticate": header, "Cache-Control": "no-store" } });
}

export function oauthToolMeta(scopes: string[]) {
  return { securitySchemes: [{ type: "oauth2", scopes }] };
}

/** Échec de vérification côté serveur, distinct d'un jeton explicitement refusé. */
export class OAuthUnavailableError extends Error {
  constructor() {
    super("OAuth verification unavailable");
    this.name = "OAuthUnavailableError";
  }
}

/**
 * Résolution Docker dynamique, sans réécrire l'origine HTTPS.
 * Le certificat, SNI, Host et audience restent ceux de l'issuer public.
 * Ne jamais désactiver la validation TLS ni suivre une redirection.
 */
async function introspectViaProxy(url: string, connectHost: string, authorization: string, body: string): Promise<unknown> {
  const target = new URL(url);
  return new Promise((resolve, reject) => {
    const req = httpsRequest(target, {
      method: "POST",
      agent: false, // nouvelle résolution à chaque introspection, pas de socket périmée
      signal: AbortSignal.timeout(5000),
      servername: target.hostname,
      rejectUnauthorized: true,
      lookup: (_hostname, options, callback) => lookup(connectHost, options, callback),
      headers: { Authorization: authorization, "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json", "Content-Length": Buffer.byteLength(body) },
    }, res => {
      res.on("error", reject);
      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        reject(new OAuthUnavailableError());
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 64 * 1024) {
          res.destroy(new OAuthUnavailableError());
          reject(new OAuthUnavailableError());
        } else chunks.push(chunk);
      });
      res.on("end", () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
        catch { reject(new OAuthUnavailableError()); }
      });
    });
    req.on("error", reject);
    req.end(body);
  });
}

/** RFC 7662 : introspection authentifiée, sans cache pour que la révocation prenne effet. */
export async function authenticateOAuth(token: string) {
  const config = oauthConfig();
  if (!token || token.length > 16384 || token.startsWith("mpg_")) return null;
  if (!config) throw new OAuthUnavailableError();
  try {
    const formEncode = (value: string) => new URLSearchParams({ v: value }).toString().slice(2);
    const credentials = Buffer.from(formEncode(config.clientId) + ":" + formEncode(config.secret)).toString("base64");
    const authorization = "Basic " + credentials;
    const body = new URLSearchParams({ token, token_type_hint: "access_token" });
    let payload: unknown;
    if (config.connectHost) {
      payload = await introspectViaProxy(config.introspection, config.connectHost, authorization, body.toString());
    } else {
      const response = await fetch(config.introspection, {
        method: "POST",
        headers: { Authorization: authorization, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      });
      // Un refus HTTP de l'IdP concerne le service ou notre client d'introspection,
      // pas nécessairement le jeton du propriétaire.
      if (!response.ok) throw new OAuthUnavailableError();
      payload = await response.json();
    }
    const claims = payload as Record<string, unknown>;
    if (!claims || typeof claims.active !== "boolean") throw new OAuthUnavailableError();
    const now = Math.floor(Date.now() / 1000);
    if (!claims || claims.active !== true || claims.iss !== config.issuer
      || typeof claims.sub !== "string" || !claims.sub
      || typeof claims.exp !== "number" || !Number.isSafeInteger(claims.exp) || claims.exp <= now
      || (claims.nbf !== undefined && (typeof claims.nbf !== "number" || !Number.isSafeInteger(claims.nbf) || claims.nbf > now))
      || (claims.token_type === undefined ? claims.typ !== "Bearer" : claims.token_type !== "Bearer" && claims.token_type !== "bearer")
      || (claims.typ !== undefined && claims.typ !== "Bearer")
      || typeof claims.scope !== "string") return null;
    const audience = typeof claims.aud === "string" ? [claims.aud] : Array.isArray(claims.aud) ? claims.aud : [];
    if (!audience.includes(config.resource)) return null;
    // Le client est issu de l'introspection, jamais d'un paramètre du modèle.
    const client = claims.client_id ?? claims.azp;
    if (typeof client !== "string" || !client
      || (claims.client_id !== undefined && claims.azp !== undefined && claims.client_id !== claims.azp)) return null;
    const oauthSubjectKey = createHash("sha256").update(JSON.stringify([config.issuer, config.resource, claims.sub, client])).digest("hex");
    const grant = await db.mcpGrant.findFirst({ where: { oauthSubjectKey, revokedAt: null, expiresAt: { gt: new Date() } } });
    if (!grant || await db.user.count() !== 1) return null;
    const tokenScopes = new Set(claims.scope.split(/\s+/));
    const scopes = grant.scopes.filter(scope => config.allowedScopes.includes(scope) && tokenScopes.has(scope));
    if (!scopes.length) return null;
    return { ...grant, scopes };
  } catch {
    // Timeout, réponse illisible, panne IdP ou base : aucun accès ni détail sensible.
    // Ne jamais déclarer invalide un jeton que nous n'avons pas pu vérifier.
    throw new OAuthUnavailableError();
  }
}
