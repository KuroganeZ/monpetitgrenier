// POST /api/visite — compte une visite de section (Paramètres →
// Fréquentation). Appelé par VisitTracker à chaque page du propriétaire.
//
// Un route handler plutôt qu'une Server Action : les actions passent une
// par une, un comptage ne doit jamais retarder un vrai envoi de
// formulaire. Le service worker laisse passer les POST (public/sw.js).

import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import { sectionOf } from "@/lib/sections";
import { visitSchema } from "@/lib/validation/visit";
import { recordVisit } from "@/server/visits";

export async function POST(request: Request) {
  const session = await auth();
  // Seules les visites du propriétaire comptent.
  if (!session?.user) return new Response(null, { status: 401 });

  const parsed = visitSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });

  const section = sectionOf(parsed.data.pathname, parsed.data.onglet, parsed.data.libraryUsage);
  if (section) {
    try {
      await recordVisit(section, new Date());
    } catch (err) {
      // Un comptage raté ne gêne personne : on le note et on passe.
      logger.error("/api/visite", { err });
    }
  }
  return new Response(null, { status: 204 });
}
