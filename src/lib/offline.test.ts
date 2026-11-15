import { describe, expect, it } from "vitest";
import { offlineBannerText } from "./offline";

describe("offlineBannerText", () => {
  it("donne le jour de la copie gardée, à l'heure de Paris", () => {
    expect(offlineBannerText("2026-11-14T20:30:00Z")).toBe(
      "Hors ligne, données du 14/11",
    );
    // 23 h 30 UTC le 14 = 0 h 30 le 15 à Paris.
    expect(offlineBannerText("2026-11-14T23:30:00Z")).toBe(
      "Hors ligne, données du 15/11",
    );
  });

  it("sans date connue, juste « Hors ligne »", () => {
    expect(offlineBannerText(null)).toBe("Hors ligne");
    expect(offlineBannerText("n'importe quoi")).toBe("Hors ligne");
  });
});
