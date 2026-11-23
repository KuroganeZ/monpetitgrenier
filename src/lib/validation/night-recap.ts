// Le bilan d'une soirée : ce qui est accepté à l'enregistrement.

import { z } from "zod";

export const nightRecapSchema = z.object({
  /** Chaque jeu proposé : joué ou non, et son gagnant éventuel. */
  games: z
    .array(
      z.object({
        nightGameId: z.string().min(1),
        played: z.boolean(),
        /** Les invités qui ont joué à ce jeu. */
        playerParticipantIds: z.array(z.string().min(1)).max(50),
        /** null : pas de gagnant (coopératif) ou pas retenu. */
        winnerParticipantId: z.string().min(1).nullable(),
      }),
    )
    .max(50),
  /** Jeux joués qui n'avaient pas été proposés : ajoutés à la soirée. */
  extraGames: z
    .array(
      z.object({
        gameId: z.string().min(1),
        playerParticipantIds: z.array(z.string().min(1)).max(50),
        winnerParticipantId: z.string().min(1).nullable(),
      }),
    )
    .max(10),
});

export type NightRecapInput = z.infer<typeof nightRecapSchema>;
