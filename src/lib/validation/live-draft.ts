// Lecture tolérante d'un brouillon de partie en direct (localStorage).
//
// Le brouillon est écrit par le compteur de points
// (components/play/live-play-form.tsx), qui en garde seul le format
// complet. L'écran « Une partie » n'en lit que le résumé : les joueurs, la
// manche, l'heure de début. C'est une frontière (le stockage d'un
// téléphone, écrit par une version de l'app peut-être plus ancienne) : on
// valide, mais sans exiger plus que ce qu'on affiche. Un champ abîmé est
// ignoré plutôt que de faire disparaître toute la reprise ; seuls des
// joueurs manquants rendent le brouillon inutilisable, comme dans le
// compteur lui-même.

import { z } from "zod";

export const liveDraftSummarySchema = z.object({
  lines: z
    .array(
      z.object({
        // Une ligne sans prénom reste une ligne : elle compte dans la liste.
        name: z.string().catch(""),
      }),
    )
    .min(1),
  turn: z
    .object({ round: z.number().int().min(1) })
    .nullish()
    .catch(null),
  startedAt: z.string().optional().catch(undefined),
});

export type LiveDraftSummary = z.infer<typeof liveDraftSummarySchema>;
