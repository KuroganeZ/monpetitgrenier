import { describe, expect, it } from "vitest";
import {
  findOrphanExtensions,
  statusOf,
  type ExtensionNode,
} from "./extensions";

function node(
  id: string,
  over: Partial<ExtensionNode> = {},
): ExtensionNode {
  return { id, name: id, parentGameId: null, ...over };
}

describe("statusOf", () => {
  it("extension + base dans la collection = jouable", () => {
    const base = node("base");
    const ext = node("ext", { parentGameId: "base" });
    expect(statusOf(ext, base)).toBe("jouable");
  });

  it("extension + base disparue = orpheline", () => {
    const ext = node("ext", { parentGameId: "supprime" });
    expect(statusOf(ext, null)).toBe("orpheline");
  });
});

describe("findOrphanExtensions", () => {
  it("signale une extension dont la base n'existe plus", () => {
    const games = [node("orpheline", { parentGameId: "disparu" })];
    const out = findOrphanExtensions(games);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ parentName: null, status: "orpheline" });
  });

  it("ne signale rien quand la base est là", () => {
    const games = [
      node("base"),
      node("ext", { parentGameId: "base" }),
    ];
    expect(findOrphanExtensions(games)).toEqual([]);
  });

  it("ignore les jeux de base (sans parent)", () => {
    expect(findOrphanExtensions([node("a"), node("b")])).toEqual([]);
  });
});
