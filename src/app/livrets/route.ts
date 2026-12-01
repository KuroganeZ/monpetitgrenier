// POST /livrets : envoi d'un livret de règles par le propriétaire.
//
// Route plutôt que Server Action : ces dernières sont plafonnées à 1 Mo.
//
// Un livret de plus de 40 Mo est enregistré tel quel, puis compressé en
// arrière-plan, après la réponse (after(), server/rulebooks.ts) : sur le
// NAS, la compression prend des minutes, trop pour faire attendre l'envoi.

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { logger } from "@/lib/logger";
import {
  isPdf,
  MAX_UPLOAD_BYTES,
  needsCompression,
  rulebookUploadSchema,
  titleFromFileName,
} from "@/lib/validation/rulebook";
import { addRulebook, compressRulebook } from "@/server/rulebooks";

const TOO_BIG = "Ce fichier dépasse 150 Mo.";

function refuse(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}

export async function POST(request: Request): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id) return refuse("Non authentifié.", 401);

  // Avant de lire le corps : inutile de charger 500 Mo pour les refuser.
  // La marge couvre l'enveloppe du formulaire.
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 1024 * 1024) return refuse(TOO_BIG, 413);

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return refuse("Aucun fichier reçu.", 400);
    if (file.size > MAX_UPLOAD_BYTES) return refuse(TOO_BIG, 413);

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

    const compressing = needsCompression(bytes.byteLength);
    if (compressing) {
      const { gameId } = parsed.data;
      after(async () => {
        try {
          await compressRulebook(result.id);
          revalidatePath(`/library/${gameId}`);
        } catch (err) {
          logger.error("compression du livret", { err });
        }
      });
    }

    revalidatePath(`/library/${parsed.data.gameId}`);
    return Response.json({ ok: true, size: bytes.byteLength, compressing });
  } catch (err) {
    logger.error("POST /livrets", { err });
    return refuse("L'envoi a échoué. Réessaie.", 500);
  }
}
