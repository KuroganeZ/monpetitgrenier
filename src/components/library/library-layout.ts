// La grille et ses espacements sont partagés entre les cartes réelles et
// la première vue de chargement (pas de changement de nombre de colonnes).
// À partir du bureau, le nombre de colonnes dépend de la largeur
// réellement disponible (rail visible ou barre haute), pas du seul
// viewport. 10.25rem (164px à la taille de police par défaut) garde les
// boîtes lisibles sans les agrandir quand le rail prend une colonne.
export const LIBRARY_GRID = "library-grid grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-3.5 lg:grid-cols-[repeat(auto-fill,minmax(10.25rem,1fr))] min-[1450px]:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]";
export const LIBRARY_PAGE = "flex min-w-0 flex-col gap-2 py-2 md:gap-3 md:py-3 lg:gap-4 lg:py-5";
export const LIBRARY_TOOLBAR = "sticky top-0 z-20 -mx-4 space-y-1.5 bg-ground md:space-y-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2";

// La mesure CSS est alimentée par le ResizeObserver de LibraryFilters.
// La petite marge laisse respirer le contour du bouton au clavier.
// z15 : au-dessus des commandes de cartes (z10), sous la recherche (z20).
export const LIBRARY_GROUP = "space-y-2.5 scroll-mt-[calc(var(--library-toolbar-height,6rem)+0.25rem)]";
export const LIBRARY_GROUP_HEADING = "sticky top-[calc(var(--library-toolbar-height,6rem)+0.25rem)] z-[15] font-heading text-lg font-extrabold [@media(max-height:30rem)]:static";

/** Le catalogue n'empile plus les six grandes tuiles sous la recherche. */
export const LIBRARY_CONTROLS = "hidden min-w-0 flex-col gap-2 md:flex md:flex-row md:items-center md:justify-between";
export const LIBRARY_CATALOGUE = "grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_clamp(15.25rem,22%,20.625rem)] xl:gap-6";
