import { describe, expect, it } from "vitest";
import {
  planStorageRename,
  sortStorageLocations,
  type StorageLocation,
} from "./storage-locations";

const LOCATIONS: StorageLocation[] = [
  { name: "Étagère salon", count: 12 },
  { name: "placard", count: 3 },
  { name: "Cave", count: 5 },
];

describe("planStorageRename", () => {
  it("ne fait rien si le nom ne change pas", () => {
    expect(planStorageRename(LOCATIONS, "placard", "placard")).toEqual({
      kind: "same",
    });
  });

  it("renomme vers un nom libre", () => {
    expect(planStorageRename(LOCATIONS, "placard", "Placard couloir")).toEqual(
      { kind: "rename", target: "Placard couloir" },
    );
  });

  it("change seulement la casse de son propre nom : simple renommage", () => {
    expect(planStorageRename(LOCATIONS, "placard", "Placard")).toEqual({
      kind: "rename",
      target: "Placard",
    });
  });

  it("fusionne vers un rangement existant", () => {
    expect(planStorageRename(LOCATIONS, "placard", "Cave")).toEqual({
      kind: "merge",
      target: "Cave",
      targetCount: 5,
    });
  });

  it("fusionne malgré la casse, en gardant l'orthographe existante", () => {
    expect(planStorageRename(LOCATIONS, "placard", "étagère SALON")).toEqual({
      kind: "merge",
      target: "Étagère salon",
      targetCount: 12,
    });
  });

  it("garde les accents distincts : pas de fusion sans accent", () => {
    expect(planStorageRename(LOCATIONS, "placard", "Etagere salon")).toEqual({
      kind: "rename",
      target: "Etagere salon",
    });
  });
});

describe("sortStorageLocations", () => {
  it("trie à la française, sans tenir compte des majuscules ni des accents", () => {
    expect(sortStorageLocations(LOCATIONS).map((l) => l.name)).toEqual([
      "Cave",
      "Étagère salon",
      "placard",
    ]);
  });

  it("ne modifie pas la liste reçue", () => {
    const copy = [...LOCATIONS];
    sortStorageLocations(LOCATIONS);
    expect(LOCATIONS).toEqual(copy);
  });
});
