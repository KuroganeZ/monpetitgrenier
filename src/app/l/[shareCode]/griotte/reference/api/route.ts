import { createHmac } from "node:crypto";
import { catalogueAuthorityEnabled, catalogueScope } from "@/server/griotte-catalogue-authority";
import { resolveLibraryAccess } from "@/server/library-share";
import { workspaceReferenceRequest, workspaceReferenceResult } from "@/lib/griotte/workspace-guest-reference";
import { sameOrigin, response, denied, readSessionJson } from "@/server/griotte-session-http";
import { checkRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
let inFlight = 0;
export async function POST(request: Request, { params }: { params: Promise<{ shareCode: string }> }) {
  if (!catalogueAuthorityEnabled()) return response(denied, 404);
  if (!sameOrigin(request)) return response(denied, 403);
  const { shareCode } = await params;
  let access;
  try { access = await resolveLibraryAccess(shareCode); }
  catch { return response(denied, 404); }
  if (!access?.workspace) return response(denied, 404);
  const rl = checkRateLimit(`guest-reference:${shareCode}`, { limit: 60, windowMs: 60_000 });
  if (!rl.allowed || inFlight >= 2) return Response.json(denied, { status: 429, headers: { "Cache-Control": "private, no-store", "Retry-After": String(Math.max(1, Math.ceil(rl.retryAfterMs / 1000))) } });
  inFlight++;
  try {
    const input = workspaceReferenceRequest.safeParse(await readSessionJson(request));
    if (!input.success) return response(denied, 400);
    const scope = await catalogueScope(access.ownerId, input.data.gameId);
    if (!scope) return response(denied, 200);
    // Les preuves sont lues avant ce deuxième contrôle de révocation.
    const current = await resolveLibraryAccess(shareCode);
    if (!current?.workspace || current.ownerId !== access.ownerId) return response(denied, 404);
    const revision = createHmac("sha256", shareCode).update(`mpg-r56-documentary:${scope.revision}`).digest("hex");
    return response(workspaceReferenceResult(scope, input.data, revision), 200);
  } catch { return response(denied, 400); }
  finally { inFlight--; }
}
