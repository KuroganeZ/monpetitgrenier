// POST /library/[id]/bot : une question au bot de règles d'un jeu.
//
// Route plutôt que Server Action : la réponse est renvoyée au fil de l'eau
// (texte brut, UTF-8), pour qu'on la lise pendant qu'elle s'écrit au lieu
// d'attendre devant une roue. Un refus (pas connecté, question invalide,
// quota, fournisseur injoignable) revient en JSON { ok: false, error }.
//
// Réservé au propriétaire connecté (pas d'accès invité, cf.
// server/rules-bot.ts), avec un quota maison pour ne pas vider le quota
// gratuit du fournisseur.

import { auth } from "@/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { rulesBotQuestionSchema } from "@/lib/validation/rules-bot";
import { askRulesBot } from "@/server/rules-bot";
import { cookies } from "next/headers";
import { PARTY_COOKIE } from "@/lib/rules-guide/context";

function refuse(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) return refuse("Non authentifié.", 401);

  const { id } = await params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = rulesBotQuestionSchema.safeParse({
    ...(typeof body === "object" && body !== null ? body : {}),
    gameId: id,
  });
  if (!parsed.success) {
    return refuse(parsed.error.issues[0]?.message ?? "Question invalide.", 400);
  }
  const rl = checkRateLimit("bot-regles", { limit: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return refuse("Doucement : 10 questions par minute au plus.", 429);
  }

  // La partie réglée pour ce jeu (cookie à l'adresse de la fiche).
  const partyCookie = (await cookies()).get(PARTY_COOKIE)?.value;
  const result = await askRulesBot({ ...parsed.data, partyCookie });
  // 200 même en cas de refus du fournisseur : le message est pour l'écran.
  if (!result.ok) return refuse(result.error, 200);
  return new Response(result.stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // Pas de tampon en route (Caddy, navigateur) : chaque morceau part.
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
