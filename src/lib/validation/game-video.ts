// Vidéos des règles : ce qui est accepté à l'ajout.

import { z } from "zod";
import { parseYoutubeUrl } from "@/lib/youtube";

// Sans Zod, à part : la liste des vidéos s'en sert dans le navigateur.
import { MAX_VIDEOS_PER_GAME } from "./limits";
export { MAX_VIDEOS_PER_GAME };

export const gameVideoSchema = z.object({
  gameId: z.string().min(1),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((u) => parseYoutubeUrl(u) !== null, {
      message: "Colle un lien de vidéo ou de playlist YouTube.",
    }),
  title: z
    .string()
    .trim()
    .max(60, "60 caractères au plus.")
    .transform((t) => (t === "" ? null : t)),
});

export type GameVideoInput = z.input<typeof gameVideoSchema>;

export const gameVideoIdSchema = z.string().min(1);
