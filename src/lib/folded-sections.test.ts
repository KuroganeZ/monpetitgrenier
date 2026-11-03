import { describe, expect, it } from "vitest";
import {
  foldedSectionsKey,
  parseFoldedSections,
  toggleFolded,
} from "@/lib/folded-sections";

describe("parseFoldedSections", () => {
  it("rien de stocké : tout est ouvert", () => {
    expect(parseFoldedSections(null)).toEqual([]);
    expect(parseFoldedSections("")).toEqual([]);
  });

  it("relit une liste de clés", () => {
    expect(parseFoldedSections('["note-3","note-4"]')).toEqual([
      "note-3",
      "note-4",
    ]);
  });

  it("ignore un contenu abîmé ou inattendu", () => {
    expect(parseFoldedSections("{pas du json")).toEqual([]);
    expect(parseFoldedSections('{"a":1}')).toEqual([]);
    expect(parseFoldedSections("[1,2]")).toEqual([]);
  });
});

describe("toggleFolded", () => {
  it("replie puis déplie, sans toucher aux autres", () => {
    const folded = toggleFolded(["nom-65"], "nom-66");
    expect(folded).toEqual(["nom-65", "nom-66"]);
    expect(toggleFolded(folded, "nom-65")).toEqual(["nom-66"]);
  });
});

describe("foldedSectionsKey", () => {
  it("une liste par tri", () => {
    expect(foldedSectionsKey("note")).not.toBe(foldedSectionsKey("nom"));
  });
});
