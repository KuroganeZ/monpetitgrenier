import { describe, expect, it } from "vitest";
import { groupLibraryGames, initialOf, reverseGroups } from "./library-groups";
import type { PlayStatsByGame } from "./library-filters";
import type { GameWithNote } from "@/server/games";

const NOW = new Date("2026-10-16T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000);

function game(id: string, extra: Partial<GameWithNote> = {}): GameWithNote {
  return {
    id,
    name: id,
    wishlist: false,
    playedBefore: false,
    bggRating: null,
    personalNote: null,
    ...extra,
  } as GameWithNote;
}

const labels = (gs: ReturnType<typeof groupLibraryGames>) =>
  gs.map((g) => `${g.label}:${g.games.map((x) => x.id).join(",")}`);

describe("initialOf", () => {
  it("retire les accents et met en majuscule", () => {
    expect(initialOf("échecs")).toBe("E");
    expect(initialOf("  Azul")).toBe("A");
  });

  it("range chiffres et symboles sous #", () => {
    expect(initialOf("7 Wonders")).toBe("#");
    expect(initialOf("¡Ay caramba!")).toBe("#");
  });
});

describe("groupLibraryGames", () => {
  it("nom : une section par lettre, # à la fin, ordre français dedans", () => {
    const out = groupLibraryGames(
      [
        game("Azul"),
        game("Exploding Kittens"),
        game("7 Wonders"),
        game("Zombicide"),
        game("Écrous"),
      ],
      "nom",
      new Map(),
      NOW,
    );
    expect(labels(out)).toEqual([
      "A:Azul",
      "E:Écrous,Exploding Kittens",
      "Z:Zombicide",
      "#:7 Wonders",
    ]);
  });

  it("dormance : jamais sortis, avant le journal, puis par ancienneté", () => {
    const stats: PlayStatsByGame = new Map([
      ["vieux", { playCount: 3, lastPlayedAt: daysAgo(400) }],
      ["recent", { playCount: 1, lastPlayedAt: daysAgo(3) }],
      ["moyen", { playCount: 2, lastPlayedAt: daysAgo(60) }],
    ]);
    const out = groupLibraryGames(
      [
        game("neuf"),
        game("avant", { playedBefore: true }),
        game("vieux"),
        game("moyen"),
        game("recent"),
        game("envie", { wishlist: true }),
      ],
      "dormance",
      stats,
      NOW,
    );
    expect(labels(out)).toEqual([
      "Jamais sortis:neuf",
      "Joués avant le journal:avant",
      "Pas sortis depuis plus d'un an:vieux",
      "Entre 1 et 6 mois:moyen",
      "Sortis ce mois-ci:recent",
      "Wishlist:envie",
    ]);
  });

  it("note : étoiles décroissantes, non notés à la fin", () => {
    const note = (rating: number) =>
      ({ rating }) as GameWithNote["personalNote"];
    const out = groupLibraryGames(
      [
        game("a", { personalNote: note(10) }),
        game("b", { personalNote: note(10) }),
        game("c"),
        // 3,5 étoiles : rejoint le palier « 3 ».
        game("d", { personalNote: note(7) }),
      ],
      "note",
      new Map(),
      NOW,
    );
    expect(labels(out)).toEqual([
      "Les reliques sacrées:a,b",
      "Pourquoi pas:d",
      "En attente du verdict:c",
    ]);
    // Le palier accompagne le nom, pour la pastille colorée ; pas de
    // palier pour les non notés.
    expect(out.map((g) => g.tier)).toEqual([5, 3, undefined]);
  });

  it("bgg : par tranche de note, sans note à la fin", () => {
    const out = groupLibraryGames(
      [
        game("top", { bggRating: 8.3 }),
        game("bon", { bggRating: 7.2 }),
        game("bof", { bggRating: 5.1 }),
        game("manuel"),
      ],
      "bgg",
      new Map(),
      NOW,
    );
    expect(labels(out)).toEqual([
      "8 et plus sur BGG:top",
      "Entre 7 et 8:bon",
      "Moins de 6:bof",
      "Sans note BGG:manuel",
    ]);
  });

  it("parties : par nombre de parties", () => {
    const stats: PlayStatsByGame = new Map([
      ["star", { playCount: 12, lastPlayedAt: daysAgo(1) }],
      ["une", { playCount: 1, lastPlayedAt: daysAgo(1) }],
    ]);
    const out = groupLibraryGames(
      [
        game("star"),
        game("une"),
        game("avant", { playedBefore: true }),
        game("zero"),
      ],
      "parties",
      stats,
      NOW,
    );
    expect(labels(out)).toEqual([
      "10 parties et plus:star",
      "Une partie:une",
      "Joués avant le journal:avant",
      "Jamais joués:zero",
    ]);
  });
});

describe("reverseGroups", () => {
  it("retourne les sections et les jeux de chaque section", () => {
    const groups = groupLibraryGames(
      [
        game("a", { durationMax: 20 } as Partial<GameWithNote>),
        game("b", { durationMax: 25 } as Partial<GameWithNote>),
        game("c", { durationMax: 90 } as Partial<GameWithNote>),
      ],
      "duree",
      new Map(),
      NOW,
    );
    expect(labels(groups)).toEqual([
      "30 min ou moins:a,b",
      "Jusqu'à deux heures:c",
    ]);
    expect(labels(reverseGroups(groups))).toEqual([
      "Jusqu'à deux heures:c",
      "30 min ou moins:b,a",
    ]);
  });
});
