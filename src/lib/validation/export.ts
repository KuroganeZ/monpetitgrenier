// Format demandé à GET /api/export?format=… (Paramètres → Données).

import { z } from "zod";

export const exportFormatSchema = z.enum(["csv", "json"]);
