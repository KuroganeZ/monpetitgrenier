// Validation du choix de colonnes envoyé par le panneau « Colonnes »
// (cf. lib/library-columns.ts).

import { z } from "zod";
import { LIBRARY_COLUMN_IDS } from "@/lib/library-columns";

export const libraryColumnsSchema = z
  .array(z.enum(LIBRARY_COLUMN_IDS))
  .max(LIBRARY_COLUMN_IDS.length);
