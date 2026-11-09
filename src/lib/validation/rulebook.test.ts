import { describe, expect, it } from "vitest";
import { isPdf, titleFromFileName } from "./rulebook";

const bytes = (s: string) => new TextEncoder().encode(s);

describe("isPdf", () => {
  it("reconnaît un PDF", () => {
    expect(isPdf(bytes("%PDF-1.7\n..."))).toBe(true);
  });

  it("refuse un autre fichier, même renommé", () => {
    expect(isPdf(bytes("<html>"))).toBe(false);
    expect(isPdf(bytes(""))).toBe(false);
  });
});

describe("titleFromFileName", () => {
  it("retire l'extension et les séparateurs", () => {
    expect(titleFromFileName("Regles_Catan-FR.PDF")).toBe("Regles Catan FR");
  });

  it("donne un titre même sans nom utile", () => {
    expect(titleFromFileName(".pdf")).toBe("Livret de règles");
  });
});
