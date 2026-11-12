// Où chercher le meilleur prix d'un jeu de la liste d'envies.
//
// Pas de comparateur automatique : aucune de ces boutiques n'offre d'accès
// public à ses prix, et lire leurs pages en cachette casserait au moindre
// changement de leur site (et leurs conditions l'interdisent). On ouvre
// plutôt leur propre recherche, déjà remplie avec le nom du jeu : un
// toucher par boutique, et idealo compare déjà des dizaines de vendeurs.
//
// Adresses de recherche vérifiées le 2026-11-12.

export type PriceShop = {
  id: string;
  name: string;
  /** Ce que la boutique apporte, en quelques mots. */
  hint: string;
  url: (name: string) => string;
};

/** Le nom du jeu, suivi de « jeu de société » pour les sites généralistes. */
const generic = (name: string) => `${name} jeu de société`;

export const PRICE_SHOPS: PriceShop[] = [
  {
    id: "idealo",
    name: "idealo",
    hint: "Compare les vendeurs",
    url: (n) => `https://www.idealo.fr/prechcat.html?q=${encodeURIComponent(generic(n))}`,
  },
  {
    id: "philibert",
    name: "Philibert",
    hint: "Boutique spécialisée",
    url: (n) =>
      `https://www.philibertnet.com/fr/recherche?search_query=${encodeURIComponent(n)}`,
  },
  {
    id: "ludum",
    name: "Ludum",
    hint: "Boutique spécialisée",
    url: (n) =>
      `https://www.ludum.fr/rechercher?controller=search&s=${encodeURIComponent(n)}`,
  },
  {
    id: "okkazeo",
    name: "Okkazeo",
    hint: "Occasion",
    url: (n) => `https://www.okkazeo.com/jeux/resultats?rech_nom=${encodeURIComponent(n)}`,
  },
  {
    id: "amazon",
    name: "Amazon",
    hint: "Généraliste",
    url: (n) => `https://www.amazon.fr/s?k=${encodeURIComponent(generic(n))}`,
  },
];

/** L'adresse de la fiche BoardGameGeek d'un jeu. */
export function bggGameUrl(bggId: number): string {
  return `https://boardgamegeek.com/boardgame/${bggId}`;
}
