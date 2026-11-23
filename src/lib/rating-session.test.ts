import { describe, expect, it } from "vitest";
import { ratingQueue } from "./rating-session";

const g = (name: string, playCount: number, playedBefore = false) => ({
  id: name,
  name,
  playCount,
  playedBefore,
});

describe("ratingQueue", () => {
  it("propose d'abord les jeux joués, puis joués avant le journal, puis les autres", () => {
    expect(
      ratingQueue([g("Zoo", 0), g("Arcs", 0, true), g("Root", 1), g("Primal", 3), g("Azul", 0)]).map(
        (x) => x.name,
      ),
    ).toEqual(["Primal", "Root", "Arcs", "Azul", "Zoo"]);
  });

  it("ne modifie pas la liste reçue", () => {
    const list = [g("B", 0), g("A", 0)];
    ratingQueue(list);
    expect(list.map((x) => x.name)).toEqual(["B", "A"]);
  });
});
