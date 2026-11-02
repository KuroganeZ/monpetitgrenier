// Thème choisi dans Paramètres. « system » suit le réglage clair / sombre
// de l'appareil : c'est le choix par défaut, y compris pour les invités,
// qui n'ont jamais accès aux Paramètres.

import { z } from "zod";

export const THEMES = ["system", "light", "dark"] as const;

export const themeSchema = z.enum(THEMES);

export type Theme = z.infer<typeof themeSchema>;
