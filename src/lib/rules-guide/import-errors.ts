// Erreurs d'import d'un guide des règles, en français lisible.
//
// Zod décrit chaque problème par un chemin technique
// (« pointsAVerifier.0.id ») et un message en anglais. Ici on :
//   - nomme l'élément concerné (« Fiche « recolter » (n° 2) ») ;
//   - traduit le problème (« champ « id » manquant ») ;
//   - REGROUPE les erreurs répétées : si les 8 points à vérifier n'ont pas
//     de champ « id », on le dit une fois, avec les champs attendus et ceux
//     trouvés dans le fichier — c'est souvent un simple nom de champ.
//
// Logique pure : utilisée par le formulaire d'import (navigateur) et par la
// Server Action.

import type { core } from "zod";

type Issue = core.$ZodIssue;
type Json = unknown;

/** Libellés des collections du format, au singulier, et champs attendus. */
const COLLECTIONS: Record<string, { label: string; nameKey?: string; fields: string[] }> = {
  modules: { label: "Module", nameKey: "id", fields: ["id", "titre"] },
  boucle: { label: "Étape de la boucle de jeu", fields: ["texte"] },
  sources: { label: "Source", nameKey: "id", fields: ["id", "titre"] },
  categories: { label: "Catégorie", nameKey: "id", fields: ["id", "titre"] },
  parcoursDecouverte: { label: "Étape du parcours", nameKey: "titre", fields: ["titre", "fiches"] },
  fiches: { label: "Fiche", nameKey: "id", fields: ["id", "titre", "cat", "essentiel"] },
  lexique: { label: "Terme du lexique", nameKey: "terme", fields: ["terme", "def"] },
  pointsAVerifier: {
    label: "Point à vérifier",
    nameKey: "titre",
    fields: ["titre (ou sujet)", "texte (ou probleme)"],
  },
  couverture: { label: "Sujet de couverture", nameKey: "sujet", fields: ["sujet", "etat"] },
};

const SUB_LABELS: Record<string, string> = {
  essentiel: "essentiel",
  detail: "détail",
  refs: "référence",
  x: "élément",
  rows: "ligne",
  head: "en-tête",
};

function at(data: Json, path: readonly PropertyKey[]): Json {
  let cur = data;
  for (const key of path) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<PropertyKey, Json>)[key];
  }
  return cur;
}

function typeName(value: Json): string {
  if (value === undefined) return "rien";
  if (value === null) return "null";
  if (Array.isArray(value)) return "une liste";
  switch (typeof value) {
    case "string":
      return "du texte";
    case "number":
      return "un nombre";
    case "boolean":
      return "vrai/faux";
    case "object":
      return "un objet";
    default:
      return typeof value;
  }
}

const EXPECTED: Record<string, string> = {
  string: "du texte",
  number: "un nombre",
  int: "un nombre entier",
  array: "une liste",
  object: "un objet",
  boolean: "vrai/faux",
};

/** « Fiche « recolter » (n° 2) › essentiel › bloc n° 1 » */
export function describePath(path: readonly PropertyKey[], data: Json): string {
  if (path.length === 0) return "Fichier";
  const parts: string[] = [];
  let i = 0;
  const head = String(path[0]);
  const coll = COLLECTIONS[head];
  if (coll && typeof path[1] === "number") {
    const index = path[1];
    const item = at(data, [head, index]);
    const name =
      coll.nameKey && item && typeof item === "object"
        ? (item as Record<string, Json>)[coll.nameKey]
        : undefined;
    parts.push(
      typeof name === "string" && name
        ? `${coll.label} « ${name} » (n° ${index + 1})`
        : `${coll.label} n° ${index + 1}`,
    );
    i = 2;
  } else if (head === "jeu") {
    parts.push("Fiche d'identité du jeu (jeu)");
    i = 1;
  }
  for (; i < path.length; i++) {
    const key = path[i];
    if (typeof key === "number") {
      const prev = String(path[i - 1] ?? "");
      parts.push(
        prev === "essentiel" || prev === "detail" ? `bloc n° ${key + 1}` : `${SUB_LABELS[prev] ?? "élément"} n° ${key + 1}`,
      );
    } else if (i < path.length - 1 || typeof path[i + 1] === "number") {
      parts.push(SUB_LABELS[String(key)] ?? String(key));
    }
  }
  return parts.join(" › ") || "En-tête du fichier";
}

/** Le dernier segment textuel du chemin : le champ en cause. */
function fieldOf(path: readonly PropertyKey[]): string | null {
  const last = path[path.length - 1];
  return typeof last === "string" ? last : null;
}

/** Le problème, en français, sans le lieu. */
export function describeProblem(issue: Issue, data: Json): string {
  const field = fieldOf(issue.path);
  const value = at(data, issue.path);
  switch (issue.code) {
    case "invalid_type": {
      if (value === undefined) return field ? `champ « ${field} » manquant` : "élément manquant";
      const expected = EXPECTED[issue.expected] ?? issue.expected;
      return `${field ? `« ${field} »` : "la valeur"} doit être ${expected} (trouvé : ${typeName(value)})`;
    }
    case "invalid_value":
      return `« ${field ?? "valeur"} » doit valoir ${issue.values.map((v) => `« ${String(v)} »`).join(" ou ")} (trouvé : « ${String(value)} »)`;
    case "invalid_union":
      if ("discriminator" in issue && issue.discriminator === "t") {
        return `type de bloc inconnu « ${String(value)} » (types possibles : p, ul, ol, steps, warn, ex, table)`;
      }
      return `${field ? `« ${field} »` : "la valeur"} n'a pas une forme acceptée`;
    case "too_small":
      if (issue.origin === "array") {
        return issue.message.startsWith("Au moins") || issue.message.startsWith("Une ")
          ? issue.message.charAt(0).toLowerCase() + issue.message.slice(1)
          : `« ${field ?? "liste"} » ne peut pas être vide`;
      }
      if (issue.origin === "string") return `« ${field ?? "texte"} » ne peut pas être vide`;
      return `« ${field ?? "valeur"} » est trop petit`;
    case "too_big":
      if (issue.origin === "string" && typeof value === "string") {
        return `« ${field ?? "texte"} » trop long : ${value.length} caractères (${String(issue.maximum)} au plus)`;
      }
      return `« ${field ?? "valeur"} » est trop grand`;
    case "invalid_format":
      return `« ${field ?? "valeur"} » invalide (« ${String(value)} ») : ${issue.message.charAt(0).toLowerCase()}${issue.message.slice(1)}`;
    default:
      // custom (références croisées) : déjà rédigé en français.
      return issue.message;
  }
}

/** Champs présents dans un objet, pour aider à repérer un nom différent. */
function keysOf(value: Json): string[] {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.keys(value as object)
    : [];
}

/**
 * Lignes d'erreur lisibles, regroupées. `max` borne l'affichage (le reste
 * est résumé en une ligne).
 */
export function formatGuideIssues(issues: readonly Issue[], data: Json, max = 12): string[] {
  const lines: string[] = [];

  // 1. Champs manquants répétés dans une même collection : une seule ligne.
  //    Clé : collection + ensemble des champs manquants de chaque élément.
  const missing = new Map<string, Map<number, Set<string>>>(); // coll → index → champs
  const rest: Issue[] = [];
  for (const issue of issues) {
    const [coll, index, field, ...more] = issue.path;
    const isMissing =
      issue.code === "invalid_type" &&
      at(data, issue.path) === undefined &&
      typeof coll === "string" &&
      COLLECTIONS[coll] &&
      typeof index === "number" &&
      typeof field === "string" &&
      more.length === 0;
    if (isMissing) {
      const byIndex = missing.get(coll as string) ?? new Map<number, Set<string>>();
      byIndex.set(index as number, (byIndex.get(index as number) ?? new Set()).add(field as string));
      missing.set(coll as string, byIndex);
    } else {
      rest.push(issue);
    }
  }

  for (const [coll, byIndex] of missing) {
    const { label, fields } = COLLECTIONS[coll];
    const total = Array.isArray(at(data, [coll])) ? (at(data, [coll]) as Json[]).length : byIndex.size;
    // Regroupe les éléments qui ont exactement les mêmes manques.
    const groups = new Map<string, number[]>();
    for (const [index, set] of byIndex) {
      const key = [...set].join(", ");
      groups.set(key, [...(groups.get(key) ?? []), index]);
    }
    for (const [fieldList, indexes] of groups) {
      const who =
        indexes.length === total && total > 1
          ? `Les ${total} éléments de « ${coll} »`
          : indexes.length === 1
            ? describePath([coll, indexes[0]], data)
            : `${label} n° ${indexes.map((i) => i + 1).join(", ")} (« ${coll} »)`;
      const found = keysOf(at(data, [coll, indexes[0]]));
      const plural = fieldList.includes(",");
      lines.push(
        `${who} : ${plural ? "champs manquants" : "champ manquant"} ${fieldList
          .split(", ")
          .map((f) => `« ${f} »`)
          .join(", ")}. Champs attendus : ${fields.join(", ")}.` +
          (found.length ? ` Champs trouvés dans le fichier : ${found.join(", ")}.` : ""),
      );
    }
  }

  // 2. Le reste, une ligne par problème, en dédoublonnant.
  const seen = new Set<string>();
  for (const issue of rest) {
    const line =
      issue.code === "custom" ? issue.message : `${describePath(issue.path, data)} : ${describeProblem(issue, data)}`;
    if (!seen.has(line)) {
      seen.add(line);
      lines.push(line);
    }
  }

  if (lines.length > max) {
    const hidden = lines.length - max;
    return [...lines.slice(0, max), `… et ${hidden} autre${hidden > 1 ? "s" : ""} problème${hidden > 1 ? "s" : ""}.`];
  }
  return lines;
}
