// Le champ est un brouillon local ; la query serveur est l'état confirmé.
export type LibrarySearchState = {
  draft: string;
  confirmed: string;
  // Les navigations peuvent être supplantées par une navigation plus
  // récente (Next les abandonne). Une confirmation intermédiaire doit
  // seulement retirer les requêtes qu'elle a remplacées, pas la frappe.
  pending: readonly string[];
};

export function createLibrarySearch(query: string): LibrarySearchState {
  return { draft: query, confirmed: query, pending: [] };
}

export function editLibrarySearch(state: LibrarySearchState, draft: string): LibrarySearchState {
  return state.draft === draft ? state : { ...state, draft };
}

export function librarySearchTarget(state: LibrarySearchState): string {
  return state.pending.at(-1) ?? state.confirmed;
}

export function submitLibrarySearch(state: LibrarySearchState, query: string): LibrarySearchState {
  if (query === librarySearchTarget(state)) return state;
  return { ...state, pending: [...state.pending, query] };
}

/** Back/forward annule le brouillon, avant même que le serveur confirme. */
export function restoreLibrarySearch(state: LibrarySearchState, query: string): LibrarySearchState {
  return {
    ...state,
    draft: query,
    pending: query === state.confirmed ? [] : [query],
  };
}

/** Un retour de notre replace confirme le résultat, pas le brouillon. Une
 * navigation externe, elle, est autoritaire sur le texte. */
export function reconcileLibrarySearch(state: LibrarySearchState, query: string): LibrarySearchState {
  if (query === state.confirmed) return state;
  const index = state.pending.lastIndexOf(query);
  if (index === -1) return createLibrarySearch(query);
  return {
    ...state,
    confirmed: query,
    pending: state.pending.slice(index + 1),
  };
}
