import { describe, expect, it } from "vitest";
import {
  createLibrarySearch,
  editLibrarySearch,
  librarySearchTarget,
  reconcileLibrarySearch,
  restoreLibrarySearch,
  submitLibrarySearch,
} from "./library-search";

describe("saisie de la recherche ludothèque", () => {
  it("ne remplace pas une nouvelle frappe par la réponse précédente", () => {
    let state = createLibrarySearch("");
    state = submitLibrarySearch(editLibrarySearch(state, "ro"), "ro");
    state = editLibrarySearch(state, "root");
    state = reconcileLibrarySearch(state, "ro");
    expect(state.draft).toBe("root");
    expect(librarySearchTarget(state)).toBe("ro");
    state = submitLibrarySearch(state, "root");
    state = reconcileLibrarySearch(state, "root");
    expect(state).toEqual(createLibrarySearch("root"));
  });

  it("garde la dernière demande quand plusieurs navigations sont en vol", () => {
    let state = createLibrarySearch("");
    state = submitLibrarySearch(editLibrarySearch(state, "r"), "r");
    state = submitLibrarySearch(editLibrarySearch(state, "ro"), "ro");
    state = reconcileLibrarySearch(state, "r");
    expect(state.draft).toBe("ro");
    expect(librarySearchTarget(state)).toBe("ro");
    state = submitLibrarySearch(editLibrarySearch(state, "root"), "root");
    // Next peut annuler la navigation intermédiaire et confirmer la dernière.
    state = reconcileLibrarySearch(state, "root");
    expect(state).toEqual(createLibrarySearch("root"));
  });

  it("permet d'effacer le texte pendant une recherche déjà partie", () => {
    let state = createLibrarySearch("");
    state = submitLibrarySearch(editLibrarySearch(state, "root"), "root");
    state = editLibrarySearch(state, "");
    expect(librarySearchTarget(state)).toBe("root");
    state = submitLibrarySearch(state, "");
    state = reconcileLibrarySearch(state, "root");
    expect(state.draft).toBe("");
    expect(librarySearchTarget(state)).toBe("");
    expect(reconcileLibrarySearch(state, "")).toEqual(createLibrarySearch(""));
  });

  it("respecte une navigation externe ou un retour navigateur", () => {
    let state = createLibrarySearch("arcs");
    state = submitLibrarySearch(editLibrarySearch(state, "root"), "root");
    state = editLibrarySearch(state, "root maraude");
    expect(reconcileLibrarySearch(state, "primal")).toEqual(createLibrarySearch("primal"));
    state = restoreLibrarySearch(state, "root");
    expect(state.draft).toBe("root");
    expect(librarySearchTarget(state)).toBe("root");
    expect(reconcileLibrarySearch(state, "root")).toEqual(createLibrarySearch("root"));
  });
});
