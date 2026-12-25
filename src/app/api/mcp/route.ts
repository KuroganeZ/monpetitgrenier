import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { authenticate, createGateway } from "@/server/mcp/gateway";
import { authenticateOAuth, oauthChallenge, OAuthUnavailableError } from "@/server/mcp/oauth";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// NAS mono-instance : limiter les appels coûteux avant l'introspection.
// Aucun jeton ni IP n'est stocké, et une rafale ne peut pas saturer l'IdP.
let authInFlight = 0;
const maxAuthInFlight = 8;
const maxBodyBytes = 1024 * 1024;

function throttled(retryMs: number) {
  return new Response(null, {
    status: 429,
    headers: { "Retry-After": String(Math.max(1, Math.ceil(retryMs / 1000))), "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request) {
  if (process.env.MPG_MCP_ENABLED !== "true") return new Response(null, { status: 404 });
  if (request.headers.has("origin")) return new Response(null, { status: 403 });
  // Transport stateless : pas de flux SSE, mais découverte OAuth pour un GET initial.
  return process.env.MPG_MCP_OAUTH_ENABLED === "true" && !request.headers.get("authorization")
    ? oauthChallenge(false) : new Response(null, { status: 405, headers: { Allow: "POST" } });
}

export async function POST(request: Request) {
  if (process.env.MPG_MCP_ENABLED !== "true") return new Response(null, { status: 404 });
  // Client serveur uniquement. Aucun accès par cookie ni depuis une origine web.
  if (request.headers.has("origin")) return new Response(null, { status: 403 });
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  const oauthEnabled = process.env.MPG_MCP_OAUTH_ENABLED === "true";
  const operator = !!token && token.startsWith("mpg_");
  if (!token || token.length > 16384) return oauthChallenge(!!token);
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null && Number(declaredLength) > maxBodyBytes) return new Response(null, { status: 413 });

  const admission = checkRateLimit("mcp:auth", { limit: 300, windowMs: 60_000 });
  if (!admission.allowed) return throttled(admission.retryAfterMs);
  if (authInFlight >= maxAuthInFlight) return throttled(1_000);
  authInFlight++;
  const grant = await (async () => {
    try {
      return operator
        ? (!oauthEnabled || process.env.MPG_MCP_OPERATOR_TOKENS_ENABLED === "true") ? await authenticate(token) : null
        : oauthEnabled ? await authenticateOAuth(token) : null;
    } catch (error) {
      if (error instanceof OAuthUnavailableError) return error;
      throw error;
    } finally {
      authInFlight--;
    }
  })();
  if (grant instanceof OAuthUnavailableError) {
    // Une panne ne vaut pas révocation. Aucune exécution MCP n'est autorisée.
    // Pas de WWW-Authenticate : le client peut réessayer avec le même jeton.
    return new Response(null, {
      status: 503,
      headers: { "Retry-After": "60", "Cache-Control": "no-store" },
    });
  }
  if (!grant) return oauthChallenge(true);
  const quota = checkRateLimit("mcp:grant:" + grant.id, { limit: 180, windowMs: 60_000 });
  if (!quota.allowed) return throttled(quota.retryAfterMs);

  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const decoder = new TextDecoder();
  let length = 0;
  let body = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBodyBytes) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    body += decoder.decode(value, { stream: true });
  }
  let parsedBody: unknown;
  try { parsedBody = JSON.parse(body + decoder.decode()); }
  catch { return new Response(null, { status: 400 }); }

  const server = createGateway(grant, !operator);
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true, sessionIdGenerator: undefined });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } finally {
    await server.close();
  }
}
