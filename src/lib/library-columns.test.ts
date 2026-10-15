import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIBRARY_COLUMNS,
  libraryTableMinWidthRem,
  NAME_COLUMN_MIN_REM,
  parseLibraryColumns,
  serializeLibraryColumns,
} from "./library-columns";

describe("parseLibraryColumns", () => {
  it("sans cookie : les colonnes par défaut", () => {
    expect(parseLibraryColumns(undefined)).toEqual(DEFAULT_LIBRARY_COLUMNS);
  });

  it("cookie vide : seulement la colonne Jeu", () => {
    expect(parseLibraryColumns("")).toEqual([]);
  });

  it("ignore l'inconnu et les doublons, garde l'ordre du tableau", () => {
    expect(parseLibraryColumns("prix, joueurs,annee,prix")).toEqual([
      "joueurs",
      "prix",
    ]);
  });
});

describe("serializeLibraryColumns", () => {
  it("écrit dans l'ordre du tableau, sans doublon", () => {
    expect(serializeLibraryColumns(["note", "joueurs", "note"])).toBe(
      "joueurs,note",
    );
  });

  it("aller-retour avec parseLibraryColumns", () => {
    const cols = parseLibraryColumns("derniere,parties,rangement");
    expect(parseLibraryColumns(serializeLibraryColumns(cols))).toEqual(cols);
  });
});

describe("libraryTableMinWidthRem", () => {
  it("additionne la colonne Jeu et les colonnes choisies", () => {
    expect(libraryTableMinWidthRem([])).toBe(NAME_COLUMN_MIN_REM);
    expect(libraryTableMinWidthRem(["joueurs", "note"])).toBe(
      NAME_COLUMN_MIN_REM + 5 + 4.5,
    );
  });
});
