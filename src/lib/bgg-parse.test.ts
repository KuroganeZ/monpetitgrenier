// Tests unitaires pour le parsing XML BGG.
//
// Les fixtures reproduisent la forme réelle de l'API BGG XML v2 :
//   - /search renvoie <items><item id=.. type=..><name value=.. /> ...
//   - /thing renvoie un <item> riche (name multiple, link, statistics...)
//
// Pièges couverts : un seul résultat (objet vs tableau), champs manquants,
// entités HTML dans la description, nom primaire vs alternatif, complexité
// à 0 (= non renseignée), bornes joueurs incohérentes.

import { describe, expect, it } from "vitest";
import {
  BggInvalidUsernameError,
  decodeHtmlEntities,
  parseCollectionXml,
  parseDetailsXml,
  parseDetailsXmlMany,
  parseSearchXml,
} from "./bgg-parse";

// ─── parseSearchXml ──────────────────────────────────────────────────────────

describe("parseSearchXml", () => {
  it("parse plusieurs résultats", () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
      <items total="2">
        <item type="boardgame" id="13">
          <name type="primary" value="Catan" />
          <yearpublished value="1995" />
        </item>
        <item type="boardgame" id="822">
          <name type="primary" value="Carcassonne" />
          <yearpublished value="2000" />
        </item>
      </items>`;
    const res = parseSearchXml(xml);
    expect(res).toEqual([
      { bggId: 13, name: "Catan", yearPublished: 1995, isExpansion: false },
      {
        bggId: 822,
        name: "Carcassonne",
        yearPublished: 2000,
        isExpansion: false,
      },
    ]);
  });

  it("gère un résultat unique (objet, pas tableau)", () => {
    const xml = `<items total="1">
      <item type="boardgame" id="13">
        <name type="primary" value="Catan" />
        <yearpublished value="1995" />
      </item>
    </items>`;
    const res = parseSearchXml(xml);
    expect(res).toHaveLength(1);
    expect(res[0].bggId).toBe(13);
  });

  it("retourne un tableau vide quand il n'y a aucun item", () => {
    expect(parseSearchXml(`<items total="0"></items>`)).toEqual([]);
  });

  it("gère une année manquante (yearPublished null)", () => {
    const xml = `<items><item type="boardgame" id="42">
      <name type="primary" value="Sans année" />
    </item></items>`;
    expect(parseSearchXml(xml)[0].yearPublished).toBeNull();
  });

  it("écarte les items sans id valide ou sans nom", () => {
    const xml = `<items>
      <item type="boardgame" id="0"><name type="primary" value="Zéro" /></item>
      <item type="boardgame" id="5"><name type="primary" value="" /></item>
      <item type="boardgame" id="7"><name type="primary" value="Valide" /></item>
    </items>`;
    const res = parseSearchXml(xml);
    expect(res).toEqual([
      { bggId: 7, name: "Valide", yearPublished: null, isExpansion: false },
    ]);
  });

  it("garde les jeux au nom purement numérique (parseAttributeValue)", () => {
    const xml = `<items><item type="boardgame" id="421">
      <name type="primary" value="1830" />
    </item></items>`;
    const res = parseSearchXml(xml);
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe("1830");
  });

  // Le plafond a quitté le parsing : on ne peut choisir les meilleurs
  // résultats qu'après avoir appris leur popularité (bgg-search-rank.ts).
  it("garde tous les résultats", () => {
    const items = Array.from({ length: 20 }, (_, i) => {
      const id = i + 1;
      return `<item type="boardgame" id="${id}"><name type="primary" value="Jeu ${id}" /></item>`;
    }).join("");
    expect(parseSearchXml(`<items>${items}</items>`)).toHaveLength(20);
  });

  it("repère les extensions", () => {
    const xml = `<items>
      <item type="boardgameexpansion" id="325"><name type="primary" value="Catan: Seafarers" /></item>
    </items>`;
    expect(parseSearchXml(xml)[0].isExpansion).toBe(true);
  });

  // Le bug visible : « Pok&#233;mon » s'affichait tel quel, parce que le
  // lecteur XML ne décode que &amp;, &lt;… et pas les références numériques.
  it("décode les références numériques dans les noms", () => {
    const xml = `<items>
      <item type="boardgame" id="1"><name type="alternate" value="Les Aventuriers du Rail &#8211; Europe" /></item>
      <item type="boardgame" id="2"><name type="primary" value="Pok&#233;mon &amp; Co" /></item>
    </items>`;
    expect(parseSearchXml(xml).map((r) => r.name)).toEqual([
      "Les Aventuriers du Rail – Europe",
      "Pokémon & Co",
    ]);
  });
});

// ─── parseDetailsXml ─────────────────────────────────────────────────────────

function detailsXml(): string {
  return `<?xml version="1.0" encoding="utf-8"?>
    <items>
      <item type="boardgame" id="13">
        <name type="alternate" sortindex="1" value="Die Siedler von Catan" />
        <name type="primary" sortindex="1" value="Catan" />
        <description>Build settlements &amp; roads.&#10;Trade resources.</description>
        <thumbnail>https://example.com/catan-thumb.jpg</thumbnail>
        <image>https://example.com/catan.jpg</image>
        <minplayers value="3" />
        <maxplayers value="4" />
        <minplaytime value="60" />
        <maxplaytime value="120" />
        <minage value="10" />
        <link type="boardgamedesigner" id="11" value="Klaus Teuber" />
        <link type="boardgamepublisher" id="93" value="KOSMOS" />
        <link type="boardgamecategory" id="1" value="Negotiation" />
        <link type="boardgamecategory" id="2" value="Economic" />
        <link type="boardgamemechanic" id="3" value="Trading" />
        <link type="boardgamemechanic" id="4" value="Dice Rolling" />
        <yearpublished value="1995" />
        <statistics>
          <ratings>
            <usersrated value="120000" />
            <average value="7.10432" />
            <averageweight value="2.31" />
          </ratings>
        </statistics>
      </item>
    </items>`;
}

describe("parseDetailsXml", () => {
  it("parse un jeu complet et choisit le nom primaire", () => {
    const d = parseDetailsXml(detailsXml(), 13);
    expect(d).not.toBeNull();
    expect(d).toEqual({
      bggId: 13,
      name: "Catan",
      alternateNames: ["Die Siedler von Catan"],
      yearPublished: 1995,
      isExpansion: false,
      usersRated: 120000,
      bggRating: 7.1,
      bestPlayers: [],
      description: "Build settlements & roads.\nTrade resources.",
      imageUrl: "https://example.com/catan.jpg",
      thumbnailUrl: "https://example.com/catan-thumb.jpg",
      minPlayers: 3,
      maxPlayers: 4,
      minPlayTime: 60,
      maxPlayTime: 120,
      minAge: 10,
      complexity: 2.31,
      publisher: "KOSMOS",
      designer: "Klaus Teuber",
      categories: ["Negotiation", "Economic"],
      mechanics: ["Trading", "Dice Rolling"],
    });
  });

  it("retourne null si l'item est absent", () => {
    expect(parseDetailsXml(`<items></items>`, 13)).toBeNull();
  });

  it("met thumbnailUrl à null quand <thumbnail> est absent", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="2" /><maxplayers value="4" />
      <image>https://example.com/x.jpg</image>
    </item></items>`;
    const d = parseDetailsXml(xml, 1);
    expect(d?.imageUrl).toBe("https://example.com/x.jpg");
    expect(d?.thumbnailUrl).toBeNull();
  });

  it("traite une complexité à 0 comme non renseignée (null)", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="2" /><maxplayers value="4" />
      <statistics><ratings><averageweight value="0" /></ratings></statistics>
    </item></items>`;
    expect(parseDetailsXml(xml, 1)?.complexity).toBeNull();
  });

  it("note BGG à 0 (personne n'a noté) → null", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="2" /><maxplayers value="4" />
      <statistics><ratings><usersrated value="0" /><average value="0" /></ratings></statistics>
    </item></items>`;
    expect(parseDetailsXml(xml, 1)?.bggRating).toBeNull();
  });

  it("ramène le nombre de joueurs entre 1 et 99", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="0" /><maxplayers value="150" />
    </item></items>`;
    const d = parseDetailsXml(xml, 1);
    expect(d?.minPlayers).toBe(1);
    expect(d?.maxPlayers).toBe(99);
  });

  it("met les durées/âge à null quand absents ou <= 0", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="2" /><maxplayers value="4" />
      <minplaytime value="0" />
    </item></items>`;
    const d = parseDetailsXml(xml, 1);
    expect(d?.minPlayTime).toBeNull();
    expect(d?.maxPlayTime).toBeNull();
    expect(d?.minAge).toBeNull();
  });

  it("met publisher/designer à null quand absents", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="2" /><maxplayers value="4" />
    </item></items>`;
    const d = parseDetailsXml(xml, 1);
    expect(d?.publisher).toBeNull();
    expect(d?.designer).toBeNull();
  });

  it("corrige maxPlayers incohérent (< minPlayers) vers minPlayers", () => {
    const xml = `<items><item id="1">
      <name type="primary" value="X" />
      <minplayers value="4" /><maxplayers value="2" />
    </item></items>`;
    const d = parseDetailsXml(xml, 1);
    expect(d?.minPlayers).toBe(4);
    expect(d?.maxPlayers).toBe(4);
  });

  it("utilise le premier nom si aucun n'est marqué primary", () => {
    const xml = `<items><item id="1">
      <name type="alternate" value="Premier" />
      <minplayers value="2" /><maxplayers value="4" />
    </item></items>`;
    expect(parseDetailsXml(xml, 1)?.name).toBe("Premier");
  });

  it("garde un nom purement numérique et le bggId demandé prime sur @_id", () => {
    // Id aliasé : on demande 99, BGG répond avec l'id canonique 1.
    const xml = `<items><item id="1">
      <name type="primary" value="1830" />
      <minplayers value="2" /><maxplayers value="6" />
    </item></items>`;
    const d = parseDetailsXml(xml, 99);
    expect(d?.name).toBe("1830");
    expect(d?.bggId).toBe(99);
  });
});

// ─── decodeHtmlEntities ──────────────────────────────────────────────────────

describe("decodeHtmlEntities", () => {
  it("décode les entités courantes et trim", () => {
    expect(decodeHtmlEntities("  a &amp; b &lt;c&gt; &quot;d&quot;  ")).toBe(
      'a & b <c> "d"',
    );
  });

  it("convertit &#10; en saut de ligne", () => {
    expect(decodeHtmlEntities("ligne1&#10;ligne2")).toBe("ligne1\nligne2");
  });

  it("décode les références numériques décimales et hexadécimales", () => {
    expect(decodeHtmlEntities("Pok&#233;mon &#x2013; &#X00E9;t&#233;")).toBe(
      "Pokémon – été",
    );
  });

  it("décode les entités nommées courantes", () => {
    expect(
      decodeHtmlEntities("&laquo;&nbsp;Oui&nbsp;&raquo; &mdash; caf&eacute;"),
    ).toBe("« Oui » — café");
  });

  // Les descriptions BGG sont échappées deux fois : le XML donne
  // « &#233; », que l'on décode ici. Mais &amp; passe en dernier, pour
  // qu'un texte qui PARLE d'entités ne soit pas décodé deux fois.
  it("décode &amp; en dernier", () => {
    expect(decodeHtmlEntities("&amp;#233;")).toBe("&#233;");
  });

  it("répare un nom UTF-8 lu comme du Latin-1", () => {
    expect(
      decodeHtmlEntities("Les Aventuriers du Rail &#195;&#169;dition"),
    ).toBe("Les Aventuriers du Rail édition");
    expect(decodeHtmlEntities("CafÃ© Express")).toBe("Café Express");
  });

  it("laisse intact un texte Latin-1 qui ne se relit pas en UTF-8", () => {
    expect(decodeHtmlEntities("Ãrmand")).toBe("Ãrmand");
  });

  it("ignore une référence numérique hors limites", () => {
    expect(decodeHtmlEntities("x &#99999999; y")).toBe("x &#99999999; y");
  });

  it("retourne null pour une entrée vide ou nulle", () => {
    expect(decodeHtmlEntities(null)).toBeNull();
    expect(decodeHtmlEntities(undefined)).toBeNull();
    expect(decodeHtmlEntities("")).toBeNull();
  });
});

// ─── parseCollectionXml ──────────────────────────────────────────────────────

describe("parseCollectionXml", () => {
  it("parse les items avec bggId, nom et statuts own/wishlist", () => {
    const xml = `<items totalitems="2">
      <item objecttype="thing" objectid="13" subtype="boardgame">
        <name sortindex="1">Catan</name>
        <status own="1" wishlist="0" />
      </item>
      <item objecttype="thing" objectid="822" subtype="boardgame">
        <name sortindex="1">Carcassonne</name>
        <status own="0" wishlist="1" />
      </item>
    </items>`;
    expect(parseCollectionXml(xml)).toEqual([
      { bggId: 13, name: "Catan", owned: true, wishlist: false },
      { bggId: 822, name: "Carcassonne", owned: false, wishlist: true },
    ]);
  });

  it("gère un item unique (objet, pas tableau)", () => {
    const xml = `<items><item objectid="13"><name>Catan</name>
      <status own="1" wishlist="0" /></item></items>`;
    expect(parseCollectionXml(xml)).toEqual([
      { bggId: 13, name: "Catan", owned: true, wishlist: false },
    ]);
  });

  it("écarte les items sans objectid ou sans nom, et une collection vide", () => {
    const xml = `<items>
      <item objectid="0"><name>X</name><status own="1" /></item>
      <item objectid="7"><name></name><status own="1" /></item>
      <item objectid="9"><name>Ok</name><status own="1" /></item>
    </items>`;
    expect(parseCollectionXml(xml)).toEqual([
      { bggId: 9, name: "Ok", owned: true, wishlist: false },
    ]);
    expect(parseCollectionXml(`<items></items>`)).toEqual([]);
  });

  it("throw BggInvalidUsernameError sur un document <errors> (pseudo inconnu)", () => {
    const xml = `<errors><error><message>Invalid username specified</message></error></errors>`;
    expect(() => parseCollectionXml(xml)).toThrow(BggInvalidUsernameError);
  });

  it("déduplique par bggId en fusionnant les statuts (OR)", () => {
    // Deux entrées collid pour le même jeu : un exemplaire possédé + une
    // entrée wishlist. Attendu : une seule ligne, owned ET wishlist.
    const xml = `<items>
      <item objectid="13"><name>Catan</name><status own="1" wishlist="0" /></item>
      <item objectid="13"><name>Catan</name><status own="0" wishlist="1" /></item>
    </items>`;
    expect(parseCollectionXml(xml)).toEqual([
      { bggId: 13, name: "Catan", owned: true, wishlist: true },
    ]);
  });

  it("garde un nom de collection purement numérique", () => {
    const xml = `<items><item objectid="421"><name>1830</name>
      <status own="1" /></item></items>`;
    expect(parseCollectionXml(xml)[0].name).toBe("1830");
  });
});

// ─── parseDetailsXmlMany ─────────────────────────────────────────────────────

describe("parseDetailsXmlMany", () => {
  it("parse plusieurs jeux et prend le bggId de @_id", () => {
    const xml = `<items>
      <item type="boardgame" id="13">
        <name type="primary" value="Catan" />
        <minplayers value="3" /><maxplayers value="4" />
      </item>
      <item type="boardgame" id="822">
        <name type="primary" value="Carcassonne" />
        <minplayers value="2" /><maxplayers value="5" />
      </item>
    </items>`;
    const res = parseDetailsXmlMany(xml);
    expect(res.map((d) => [d.bggId, d.name])).toEqual([
      [13, "Catan"],
      [822, "Carcassonne"],
    ]);
    expect(res[1].maxPlayers).toBe(5);
  });

  it("gère un item unique et une réponse vide", () => {
    const single = `<items><item id="13">
      <name type="primary" value="Catan" />
      <minplayers value="3" /><maxplayers value="4" />
    </item></items>`;
    expect(parseDetailsXmlMany(single)).toHaveLength(1);
    expect(parseDetailsXmlMany(`<items></items>`)).toEqual([]);
  });
});

describe("sondage du nombre de joueurs", () => {
  const row = (players: string, best: number, reco: number, not: number) => `
    <results numplayers="${players}">
      <result value="Best" numvotes="${best}" />
      <result value="Recommended" numvotes="${reco}" />
      <result value="Not Recommended" numvotes="${not}" />
    </results>`;

  const xml = (rows: string, totalVotes = 120) => `
    <items>
      <item type="boardgame" id="42">
        <name type="primary" value="Exemple" />
        <minplayers value="2" />
        <maxplayers value="5" />
        <poll name="suggested_playerage" title="Age" totalvotes="9"></poll>
        <poll name="suggested_numplayers" title="Players" totalvotes="${totalVotes}">
          ${rows}
        </poll>
      </item>
    </items>`;

  it("retient les nombres où « Best » arrive devant", () => {
    const rows =
      row("1", 90, 1, 1) +
      row("2", 5, 30, 40) +
      row("3", 60, 20, 2) +
      row("4", 70, 25, 3) +
      row("5", 10, 50, 20) +
      row("5+", 80, 1, 1);
    expect(parseDetailsXml(xml(rows), 42)?.bestPlayers).toEqual([3, 4]);
  });

  it("ne retient pas une égalité", () => {
    expect(parseDetailsXml(xml(row("3", 20, 20, 2)), 42)?.bestPlayers).toEqual(
      [],
    );
  });

  it("ignore un sondage trop peu voté", () => {
    expect(parseDetailsXml(xml(row("3", 3, 0, 0), 3), 42)?.bestPlayers).toEqual(
      [],
    );
  });

  it("reste vide sans sondage", () => {
    const noPoll = `<items><item type="boardgame" id="42">
      <name type="primary" value="Exemple" /></item></items>`;
    expect(parseDetailsXml(noPoll, 42)?.bestPlayers).toEqual([]);
  });
});
