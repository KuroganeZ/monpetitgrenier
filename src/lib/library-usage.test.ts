import { expect, it } from "vitest";
import { libraryUsageOf } from "./library-usage";

it("reconnaît les usages de la collection, sans conserver les autres filtres", () => {
  expect(libraryUsageOf("/", new URLSearchParams("soir=1&joueurs=4&q=jeu"))).toBe("ce-soir");
  expect(libraryUsageOf("/", new URLSearchParams("sort=dormance"))).toBe("oublies");
  expect(libraryUsageOf("/", new URLSearchParams("rayon=ressortir"))).toBe("oublies");
  expect(libraryUsageOf("/library", new URLSearchParams("soir=1"))).toBe("ce-soir");
  expect(libraryUsageOf("/", new URLSearchParams("sort=alphabetique&q=soir%3D1"))).toBeNull();
  expect(libraryUsageOf("/", new URLSearchParams("soir=0"))).toBeNull();
  expect(libraryUsageOf("/library/jeu", new URLSearchParams("soir=1"))).toBeNull();
  expect(libraryUsageOf("/n/code", new URLSearchParams("sort=dormance"))).toBeNull();
});
