import type { LibraryUsage } from "./library-usage";

// Les destinations sont des usages, pas des actions de création.
// Les anciennes URLs continuent à servir leurs pages existantes.
export const sections = [
  { href: "/", label: "Ludothèque", roots: ["/library", "/listes", "/tri", "/oublies"] },
  { href: "/jouer", label: "Jouer", roots: ["/jouer", "/parties", "/nights", "/tonight"] },
  { href: "/griotte", label: "Griotte", roots: ["/griotte", "/livrets"] },
  { href: "/history", label: "Journal", roots: ["/history", "/bilan", "/leaderboard", "/defis", "/retro"] },
] as const;

export const menuSection = { href: "/more", label: "Menu", roots: ["/more", "/amis", "/settings"] } as const;

export type OwnerSection = (typeof sections)[number]["href"] | typeof menuSection.href;

export function currentSection(path: string, usage: LibraryUsage | null = null): OwnerSection {
  // /tonight garde ses favoris, mais redirige vers le mode /?soir=1.
  // Le repère doit rester Jouer durant le questionnaire et les résultats.
  if ((path === "/" || path === "/library") && usage === "ce-soir") return "/jouer";
  // Un guide ouvert depuis une fiche rejoint Griotte, mais /library/new
  // (création/import) et /library/[id]/edit restent dans la collection.
  if (/^\/library\/(?!new\/)[^/]+\/(?:guide|bot|livrets)(?:\/|$)/.test(path)) {
    return "/griotte";
  }
  if (path === "/") return "/";
  return sections.find(item =>
    item.roots.some(root => path === root || path.startsWith(root + "/")))?.href ?? "/more";
}

export const contextLinks: Record<OwnerSection, readonly { href: string; label: string }[]> = {
  "/": [
    { href: "/listes", label: "Mes listes" },
    { href: "/listes?liste=achats", label: "Mes acquisitions" },
    { href: "/tri", label: "Noter mes jeux" },
    { href: "/oublies", label: "Jeux oubliés" },
    { href: "/?sort=rangement&view=grid&status=owned", label: "Où sont mes jeux ?" },
  ],
  "/jouer": [
    { href: "/tonight", label: "Ce soir" },
    { href: "/nights", label: "Mes soirées" },
    { href: "/parties/nouvelle?mode=direct", label: "Lancer une partie" },
    { href: "/parties/nouvelle?mode=fini", label: "Saisir un résultat" },
    { href: "/parties/nouvelle?hors=1", label: "Partie hors collection" },
  ],
  "/griotte": [],
  "/history": [
    { href: "/bilan", label: "Bilan" },
    { href: "/leaderboard", label: "Classements" },
    { href: "/defis", label: "Défis" },
    { href: "/retro", label: "Rétrospective de l'année" },
  ],
  "/more": [
    { href: "/amis", label: "Amis" },
    { href: "/settings#partage", label: "Partager ma ludothèque" },
    { href: "/settings", label: "Paramètres" },
  ],
};
