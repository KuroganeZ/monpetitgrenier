// L'orchestration de la recherche BGG, réseau simulé.
//
// Sans jeton BGG en local, c'est le seul moyen de vérifier l'enchaînement
// complet : /search → choix des candidats → /thing groupé → classement,
// et le raccourci « lien de page ».

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const SEARCH_XML = `<items total="4">
  <item type="boardgame" id="1001"><name type="primary" value="Catan: Obscure Fan Map" /></item>
  <item type="boardgameexpansion" id="325"><name type="primary" value="Catan: Seafarers" /></item>
  <item type="boardgame" id="13"><name type="primary" value="Catan" /><yearpublished value="1995" /></item>
  <item type="boardgame" id="2000"><name type="alternate" value="Catan Junior" /></item>
</items>`;

function thingItem(id: number, name: string, usersRated: number, type = "boardgame") {
  return `<item type="${type}" id="${id}">
    <thumbnail>https://example.com/${id}.jpg</thumbnail>
    <name type="primary" value="${name}" />
    <yearpublished value="2000" />
    <minplayers value="3" /><maxplayers value="4" />
    <minplaytime value="60" /><maxplaytime value="90" />
    <statistics><ratings><usersrated value="${usersRated}" /><averageweight value="2" /></ratings></statistics>
  </item>`;
}

const THING_XML = `<items>
  ${thingItem(1001, "Catan: Obscure Fan Map", 12)}
  ${thingItem(325, "Catan: Seafarers", 30000, "boardgameexpansion")}
  ${thingItem(13, "Catan", 120000)}
  ${thingItem(2000, "Catan Junior", 5000)}
</items>`;

let calls: string[] = [];

beforeEach(() => {
  vi.resetModules();
  calls = [];
  process.env.BGG_TOKEN = "jeton-de-test";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      const body = url.includes("/search?")
        ? SEARCH_XML
        : url.includes("/thing?id=13&")
          ? `<items>${thingItem(13, "Catan", 120000)}</items>`
          : THING_XML;
      return new Response(body, { status: 200 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("searchGames", () => {
  it("enrichit et classe : le titre exact, puis les plus populaires", async () => {
    const { searchGames } = await import("./bgg");
    const results = await searchGames("catan");

    expect(results.map((r) => r.bggId)).toEqual([13, 325, 2000, 1001]);
    expect(results[0]).toMatchObject({
      name: "Catan",
      thumbnailUrl: "https://example.com/13.jpg",
      minPlayers: 3,
      maxPlayers: 4,
      usersRated: 120000,
    });
    expect(results[1].isExpansion).toBe(true);
    // Une recherche + un seul /thing groupé.
    expect(calls).toHaveLength(2);
  });

  it("ne cherche que le jeu désigné par un lien de page", async () => {
    const { searchGames } = await import("./bgg");
    const results = await searchGames(
      "https://boardgamegeek.com/boardgame/13/catan",
    );

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ bggId: 13, name: "Catan" });
    expect(calls.some((u) => u.includes("/search?"))).toBe(false);
  });

  it("garde les noms seuls si l'enrichissement échoue", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("/search?")
          ? new Response(SEARCH_XML, { status: 200 })
          : new Response("", { status: 500 }),
      ),
    );
    const { searchGames } = await import("./bgg");
    const results = await searchGames("catan");

    expect(results).toHaveLength(4);
    expect(results[0].name).toBe("Catan");
    expect(results[0].thumbnailUrl).toBeUndefined();
  });

  it("ne redemande pas à BGG un jeu déjà en cache", async () => {
    const { searchGames, getGameDetails } = await import("./bgg");
    await getGameDetails(13);
    calls = [];
    await searchGames("catan");

    const thing = calls.find((u) => u.includes("/thing?"));
    expect(thing).toBeDefined();
    expect(thing).not.toMatch(/[=,]13(,|&)/);
  });
});
