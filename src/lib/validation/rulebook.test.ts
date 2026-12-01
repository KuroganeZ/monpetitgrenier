import { describe, expect, it } from "vitest";
import {
  isPdf,
  megabytes,
  needsCompression,
  rulebookUploadResultSchema,
  titleFromFileName,
  uploadNote,
} from "./rulebook";

const MB = 1024 * 1024;

describe("needsCompression", () => {
  it("compresse au-delà de 40 Mo seulement", () => {
    expect(needsCompression(40 * MB)).toBe(false);
    expect(needsCompression(40 * MB + 1)).toBe(true);
  });
});

describe("megabytes", () => {
  it("écrit le poids à la française", () => {
    expect(megabytes(12.34 * MB)).toBe("12,3 Mo");
  });
});

describe("uploadNote", () => {
  it("annonce la compression en cours", () => {
    expect(uploadNote(90 * MB, true)).toContain("Le serveur le compresse (90,0 Mo au départ)");
  });

  it("prévient qu'un livret de plus de 50 Mo échappe à Griotte", () => {
    expect(uploadNote(55 * MB, false)).toContain("Griotte ne pourra pas le lire");
  });

  it("ne dit rien d'un livret ordinaire", () => {
    expect(uploadNote(8 * MB, false)).toBeNull();
  });
});

describe("rulebookUploadResultSchema", () => {
  it("lit la réponse d'un envoi réussi, refuse une erreur", () => {
    expect(
      rulebookUploadResultSchema.safeParse({ ok: true, size: 10, compressing: false }).success,
    ).toBe(true);
    expect(rulebookUploadResultSchema.safeParse({ ok: false, error: "x" }).success).toBe(false);
  });
});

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
