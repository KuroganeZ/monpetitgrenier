// Schéma de validation pour les formulaires d'ajout / d'édition d'un jeu.
// Partagé entre client (RHF / zodResolver) et serveur (Server Action).
//
// Convention :
//   - Champs texte optionnels : `string` (chaîne vide "" = "non rempli")
//     → la conversion "" → null est faite par `createGame` / `updateGame`.
//   - Champs numériques optionnels : `number | null`.
// Cela garde le type d'entrée et de sortie identiques, ce qui simplifie RHF.

import { z } from "zod";
import type { BggGameDetails } from "@/lib/bgg-parse";

/**
 * Nombre de joueurs maximum saisissable. Large exprès : certains jeux
 * d'ambiance annoncent 30, 50 joueurs ou plus sur BGG.
 */
export const MAX_PLAYERS = 99;

export const gameFormSchema = z
  .object({
    name: z.string().trim().min(1, "Le nom est requis").max(120, "Trop long"),
    // Les descriptions BGG peuvent être longues (2k-5k chars typiques).
    description: z.string().trim().max(10000, "Trop long"),
    // Règles libres au format Markdown léger. 20000 chars laissent la place
    // pour une explication complète + variantes.
    rules: z.string().trim().max(20000, "Trop long"),

    minPlayers: z
      .number({ message: "Requis" })
      .int("Doit être un entier")
      .min(1, "Au moins 1")
      .max(MAX_PLAYERS, `Au plus ${MAX_PLAYERS}`),
    maxPlayers: z
      .number({ message: "Requis" })
      .int("Doit être un entier")
      .min(1, "Au moins 1")
      .max(MAX_PLAYERS, `Au plus ${MAX_PLAYERS}`),

    durationMin: z
      .number()
      .int()
      .min(5, "≥ 5 min")
      .max(600, "≤ 600 min")
      .nullable(),
    durationMax: z
      .number()
      .int()
      .min(5, "≥ 5 min")
      .max(600, "≤ 600 min")
      .nullable(),

    complexity: z
      .number()
      .min(1, "Entre 1 et 5")
      .max(5, "Entre 1 et 5")
      .nullable(),

    minAge: z.number().int().min(1).max(99).nullable(),

    // Temps logistiques (fiche-outil) : installation et explication.
    setupMinutes: z.number().int().min(1, "≥ 1 min").max(120, "≤ 120 min").nullable(),
    explainMinutes: z.number().int().min(1, "≥ 1 min").max(120, "≤ 120 min").nullable(),
    // Rangement de la boîte (texte libre court).
    storageLocation: z.string().trim().max(120, "Trop long"),

    publisher: z.string().trim().max(120, "Trop long"),
    designer: z.string().trim().max(120, "Trop long"),

    wishlist: z.boolean(),
    typeIds: z.array(z.string()),

    imageUrl: z
      .string()
      .trim()
      .max(2000, "URL trop longue")
      .refine(
        (s) => s === "" || /^https?:\/\//i.test(s),
        "Doit commencer par http:// ou https://",
      ),

    // Demi-étoiles : 1..10 (9 = 4,5 étoiles). Cf. lib/rating.ts.
    rating: z.number().int().min(1).max(10).nullable(),
    comment: z.string().trim().max(10000, "Trop long"),
    // Prix d'achat en EUROS côté formulaire (converti en centimes pour la
    // DB par normalizeForDb). Décimales autorisées (34,90 €).
    price: z
      .number()
      .min(0, "Positif")
      .max(1000, "≤ 1000 €")
      .nullable(),
  })
  .refine((d) => d.minPlayers <= d.maxPlayers, {
    message: "Doit être ≥ au minimum",
    path: ["maxPlayers"],
  })
  .refine(
    (d) =>
      d.durationMin == null ||
      d.durationMax == null ||
      d.durationMin <= d.durationMax,
    { message: "Doit être ≥ au minimum", path: ["durationMax"] },
  );

export type GameFormValues = z.infer<typeof gameFormSchema>;

// Note perso posée d'un geste (appui long sur une boîte, fiche du jeu),
// sans passer par le formulaire d'édition. null = effacer la note.
export const gameRatingSchema = z.object({
  gameId: z.string().min(1),
  // Demi-étoiles : 1..10 (9 = 4,5 étoiles). Cf. lib/rating.ts.
  rating: z.number().int().min(1).max(10).nullable(),
});

// Jeu de base passé aux actions d'ajout (?extensionOf=) : le jeu créé
// devient son extension. null = jeu indépendant.
export const extensionOfSchema = z.string().min(1).max(100).nullable();

// Pseudo BGG pour l'import de collection. On ne restreint pas les caractères
// (BGG est permissif), juste présence + longueur.
export const bggUsernameSchema = z
  .string()
  .trim()
  .min(1, "Pseudo BGG requis")
  .max(100, "Trop long");

export const defaultGameFormValues: GameFormValues = {
  name: "",
  description: "",
  rules: "",
  minPlayers: 2,
  maxPlayers: 4,
  durationMin: null,
  durationMax: null,
  complexity: null,
  minAge: null,
  setupMinutes: null,
  explainMinutes: null,
  storageLocation: "",
  publisher: "",
  designer: "",
  wishlist: false,
  typeIds: [],
  imageUrl: "",
  rating: null,
  comment: "",
  price: null,
};

/**
 * Prérempli de l'étape « Vérifie » à partir des détails BGG.
 *
 * BGG n'est pas tenu par nos bornes : 0 joueur, 0 minute, 1 000 minutes,
 * des descriptions sans fin… Tout est ramené dans ce que gameFormSchema
 * accepte, sinon le formulaire refuserait un import qu'on n'a pas touché.
 * Une valeur qui n'a pas de sens (0 minute) devient « non renseignée ».
 *
 * `name` : le nom choisi dans la recherche, souvent le titre français.
 * Gardé seulement s'il fait partie des noms que BGG connaît pour ce jeu.
 */
export function bggDetailsToFormValues(
  details: BggGameDetails,
  options: { name?: string; wishlist?: boolean } = {},
): GameFormValues {
  const knownNames = [details.name, ...details.alternateNames];
  const name =
    options.name && knownNames.includes(options.name)
      ? options.name
      : details.name;

  const players = (n: number) => Math.min(Math.max(n, 1), MAX_PLAYERS);
  const minPlayers = players(details.minPlayers);
  const maxPlayers = Math.max(players(details.maxPlayers), minPlayers);

  // 0 = « BGG ne sait pas » ; au-delà de 600, on plafonne.
  const minutes = (n: number | null) =>
    n == null || n < 5 ? null : Math.min(n, 600);
  const durationMin = minutes(details.minPlayTime);
  const durationMax = minutes(details.maxPlayTime);

  return {
    ...defaultGameFormValues,
    name: name.slice(0, 120),
    description: (details.description ?? "").slice(0, 10000),
    minPlayers,
    maxPlayers,
    durationMin,
    durationMax:
      durationMin != null && durationMax != null && durationMax < durationMin
        ? durationMin
        : durationMax,
    // Arrondi au dixième : le champ a step=0.1, et le navigateur bloque
    // l'envoi d'un 2,3456 (dans une section repliée, sans qu'on le voie).
    complexity:
      details.complexity != null && details.complexity >= 1
        ? Math.min(Math.round(details.complexity * 10) / 10, 5)
        : null,
    minAge:
      details.minAge != null && details.minAge >= 1
        ? Math.min(details.minAge, 99)
        : null,
    publisher: (details.publisher ?? "").slice(0, 120),
    designer: (details.designer ?? "").slice(0, 120),
    imageUrl: details.imageUrl ?? "",
    wishlist: options.wishlist ?? false,
  };
}

/** Convertit les "" en null avant insertion en DB. */
export function normalizeForDb(input: GameFormValues) {
  return {
    name: input.name,
    description: input.description || null,
    rules: input.rules || null,
    minPlayers: input.minPlayers,
    maxPlayers: input.maxPlayers,
    durationMin: input.durationMin,
    durationMax: input.durationMax,
    complexity: input.complexity,
    minAge: input.minAge,
    setupMinutes: input.setupMinutes,
    explainMinutes: input.explainMinutes,
    storageLocation: input.storageLocation || null,
    publisher: input.publisher || null,
    designer: input.designer || null,
    wishlist: input.wishlist,
    typeIds: input.typeIds,
    imageUrl: input.imageUrl || null,
    rating: input.rating,
    comment: input.comment || null,
    // Euros → centimes : Math.round évite les 3490.0000000000005 du binaire.
    priceCents: input.price == null ? null : Math.round(input.price * 100),
  };
}
