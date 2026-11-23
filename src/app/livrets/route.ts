// POST /livrets : envoi d'un livret de règles par le propriétaire.
//
// Route plutôt que Server Action : ces dernières sont plafonnées à 1 Mo.

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import {
  isPdf,
  MAX_RULEBOOK_BYTES,
  rulebookUploadSchema,
  titleFromFileName,
} from "@/lib/validation/rulebook";
import { addRulebook } from "@/server/rulebooks";

const TOO_BIG = "Ce fichier dépasse 40 Mo.";

function refuse(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) return refuse("Non authentifié.", 401);

  // Avant de lire le corps : inutile de charger 500 Mo pour les refuser.
  // La marge couvre l'enveloppe du formulaire.
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_RULEBOOK_BYTES + 1024 * 1024) return refuse(TOO_BIG, 413);

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return refuse("Aucun fichier reçu.", 400);
    if (file.size > MAX_RULEBOOK_BYTES) return refuse(TOO_BIG, 413);

    const parsed = rulebookUploadSchema.safeParse({
      gameId: form.get("gameId"),
      title: titleFromFileName(file.name),
    });
    if (!parsed.success) return refuse("Données invalides.", 400);

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPdf(bytes)) return refuse("Ce fichier n'est pas un PDF.", 415);

    const result = await addRulebook({
      ...parsed.data,
      fileName: file.name,
      bytes,
    });
    if (!result.ok) return refuse(result.error, 409);

    revalidatePath(`/library/${parsed.data.gameId}`);
    return Response.json({ ok: true });
  } catch (err) {
    logger.error("POST /livrets", { err });
    return refuse("L'envoi a échoué. Réessaie.", 500);
  }
}
