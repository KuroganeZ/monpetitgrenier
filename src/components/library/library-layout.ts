// La grille et ses espacements sont partagés entre les cartes réelles et
// la première vue de chargement (pas de changement de nombre de colonnes).
// À partir du bureau, le nombre de colonnes dépend de la largeur
// réellement disponible (rail visible ou barre haute), pas du seul
// viewport. 10.25rem (164px à la taille de police par défaut) garde les
// boîtes lisibles sans les agrandir quand le rail prend une colonne.
export const LIBRARY_GRID = "library-grid grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-[repeat(auto-fill,minmax(10.25rem,1fr))]";
export const LIBRARY_PAGE = "flex min-w-0 flex-col gap-5 py-4 lg:py-6";
export const LIBRARY_TOOLBAR = "sticky top-0 z-20 -mx-4 space-y-3 bg-ground px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2";
