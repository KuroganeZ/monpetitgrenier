// Validation des sections repliées de la ludothèque, relues depuis le
// localStorage (cf. lib/folded-sections.ts) : une donnée qui a pu être
// abîmée ou écrite par une ancienne version de l'app.

import { z } from "zod";

/** Clés de section (« note-0 », « nom-65 »…), cf. groupLibraryGames. */
export const foldedSectionsSchema = z.array(z.string().max(40)).max(100);
