// Les sections de l'app, pour le compteur de visites (Paramètres →
// Fréquentation). Logique pure : d'une adresse, on déduit la section.
//
// Le but est de voir ce qui sert et ce qui dort, pour trier les fonctions
// comme on l'a fait avec la wishlist et l'aide de jeu. On compte donc par
// usage (« Guide des règles », « Une partie »), pas par page : la fiche
// d'un jeu compte pour « Fiche de jeu » quel que soit le jeu.
//
// Seules les pages du propriétaire sont comptées. Les invités (/n, /l)
// n'ont rien à trier.

import type { LibraryUsage } from "./library-usage";

export const SECTIONS = [
  { key: "ludotheque", label: "Ludothèque" },
  { key: "fiche", label: "Fiche de jeu" },
  { key: "regles", label: "Règles et livrets" },
  { key: "guide", label: "Guide des règles" },
  { key: "parties-jeu", label: "Parties d'un jeu" },
  { key: "ajout", label: "Ajouter un jeu" },
  { key: "edition", label: "Modifier un jeu" },
  { key: "partie", label: "Une partie" },
  { key: "jouer", label: "Jouer" },
  { key: "griotte", label: "Griotte" },
  { key: "soirees", label: "Soirées" },
  { key: "soiree", label: "Une soirée" },
  { key: "ce-soir", label: "Ce soir" },
  { key: "amis", label: "Amis" },
  { key: "classements", label: "Classements" },
  { key: "defis", label: "Défis" },
  { key: "bilan", label: "Bilan" },
  { key: "retro", label: "Rétrospective" },
  { key: "listes", label: "Mes listes (prêts, extensions)" },
  { key: "oublies", label: "Jeux oubliés" },
  { key: "tri", label: "Tri de la collection" },
  { key: "historique", label: "Historique" },
  { key: "plus", label: "Menu" },
  { key: "parametres", label: "Paramètres" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];

const KEYS = new Set<string>(SECTIONS.map((s) => s.key));

export function isSectionKey(value: string): value is SectionKey {
  return KEYS.has(value);
}

/** Les pages de premier niveau qui sont une section à elles seules. */
const TOP_LEVEL: Record<string, SectionKey> = {
  library: "ludotheque",
  parties: "partie",
  jouer: "jouer",
  griotte: "griotte",
  tonight: "ce-soir",
  amis: "amis",
  leaderboard: "classements",
  defis: "defis",
  bilan: "bilan",
  retro: "retro",
  listes: "listes",
  oublies: "oublies",
  tri: "tri",
  history: "historique",
  more: "plus",
  settings: "parametres",
};

/**
 * La section d'une adresse du propriétaire, ou null si elle n'en a pas
 * (page de connexion, pages invités, adresse inconnue).
 *
 * `onglet` est le paramètre ?onglet= de la fiche jeu : « Règles » et
 * « Parties » y sont des usages à part entière. Les modes historiques
 * « Ce soir » et « Jeux oubliés » sont déduits d'un choix fermé client ;
 * aucune recherche libre ni valeur de filtre n'est enregistrée.
 */
export function sectionOf(
  pathname: string,
  onglet: string | null = null,
  usage: LibraryUsage | null = null,
): SectionKey | null {
  if ((pathname === "/" || pathname === "/library") && usage) return usage;
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return "ludotheque";
  const [top, second, third] = parts;

  if (top === "library") {
    if (!second) return "ludotheque";
    if (second === "new") return "ajout";
    if (third === "edit") return "edition";
    if (third === "guide") return "guide";
    if (third === "livrets") return "regles";
    if (third) return null;
    if (onglet === "regles") return "regles";
    if (onglet === "parties") return "parties-jeu";
    return "fiche";
  }

  if (top === "nights") {
    // /nights/new et /nights/[id]/edit préparent une soirée : c'est la
    // gestion des soirées, comme la liste.
    if (!second || second === "new" || third === "edit") return "soirees";
    return "soiree";
  }

  return TOP_LEVEL[top] ?? null;
}

/** Le jour d'une visite, à l'heure de Paris : « 2026-12-06 ». */
export function visitDay(now: Date): string {
  // en-CA écrit les dates en AAAA-MM-JJ.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
