import { describe, expect, it } from "vitest";
import {
  breakdownExtensions,
  findOrphanExtensions,
  statusOf,
  type ExtensionNode,
} from "./extensions";

function node(
  id: string,
  over: Partial<ExtensionNode> = {},
): ExtensionNode {
  return { id, name: id, wishlist: false, parentGameId: null, ...over };
}

describe("statusOf", () => {
  it("extension possédée + base possédée = jouable", () => {
    const base = node("base");
    const ext = node("ext", { parentGameId: "base" });
    expect(statusOf(ext, base)).toBe("jouable");
  });

  it("extension possédée + base seulement en wishlist = orpheline", () => {
    const base = node("base", { wishlist: true });
    const ext = node("ext", { parentGameId: "base" });
    expect(statusOf(ext, base)).toBe("orpheline");
  });

  it("extension possédée + base disparue = orpheline", () => {
    const ext = node("ext", { parentGameId: "supprime" });
    expect(statusOf(ext, null)).toBe("orpheline");
  });

  it("extension en wishlist = souhaitée, quel que soit l'état de la base", () => {
    const ext = node("ext", { parentGameId: "base", wishlist: true });
    expect(statusOf(ext, null)).toBe("souhaitee");
    expect(statusOf(ext, node("base", { wishlist: true }))).toBe("souhaitee");
  });
});

describe("findOrphanExtensions", () => {
  it("signale une extension possédée dont la base est en wishlist", () => {
    const games = [
      node("wingspan", { name: "Wingspan", wishlist: true }),
      node("oceanie", { name: "Océanie", parentGameId: "wingspan" }),
    ];
    const out = findOrphanExtensions(games);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      extensionName: "Océanie",
      parentName: "Wingspan",
      parentIsWishlist: true,
      status: "orpheline",
    });
  });

  it("signale une extension dont la base n'existe plus", () => {
    const games = [node("orpheline", { parentGameId: "disparu" })];
    const out = findOrphanExtensions(games);
    expect(out).toHaveLength(1);
    expect(out[0].parentName).toBeNull();
    expect(out[0].parentIsWishlist).toBe(false);
  });

  it("ne signale rien quand la base est possédée", () => {
    const games = [
      node("base"),
      node("ext", { parentGameId: "base" }),
    ];
    expect(findOrphanExtensions(games)).toEqual([]);
  });

  it("ignore les extensions en wishlist (projet d'achat, pas anomalie)", () => {
    const games = [
      node("base", { wishlist: true }),
      node("ext", { parentGameId: "base", wishlist: true }),
    ];
    expect(findOrphanExtensions(games)).toEqual([]);
  });

  it("ignore les jeux de base (sans parent)", () => {
    expect(findOrphanExtensions([node("a"), node("b")])).toEqual([]);
  });
});

describe("breakdownExtensions", () => {
  it("compte possédées et souhaitées", () => {
    expect(
      breakdownExtensions([
        { wishlist: false },
        { wishlist: false },
        { wishlist: true },
      ]),
    ).toEqual({ total: 3, owned: 2, wishlist: 1 });
  });

  it("gère la liste vide", () => {
    expect(breakdownExtensions([])).toEqual({
      total: 0,
      owned: 0,
      wishlist: 0,
    });
  });
});
