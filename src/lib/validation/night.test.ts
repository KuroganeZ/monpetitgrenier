import { describe, expect, it } from "vitest";
import { nightFormSchema, normalizeNightForDb } from "./night";

const input = (...dates: string[]) => ({
  title: "Soirée",
  dates: dates.map((value) => ({ value })),
  location: "",
  description: "",
});

const A = "2026-12-05T19:00:00.000Z";
const B = "2026-12-12T19:00:00.000Z";

describe("normalizeNightForDb", () => {
  it("garde une soirée classique pour une seule date", () => {
    const data = normalizeNightForDb(input(A));
    expect(data.datePending).toBe(false);
    expect(data.date).toEqual(new Date(A));
    expect(data.dateOptions).toEqual([]);
  });

  it("ouvre un sondage pour plusieurs dates, daté de la dernière", () => {
    const data = normalizeNightForDb(input(B, A));
    expect(data.datePending).toBe(true);
    expect(data.date).toEqual(new Date(B));
    expect(data.dateOptions).toEqual([new Date(A), new Date(B)]);
  });

  it("ne compte qu'une fois une date saisie deux fois", () => {
    const data = normalizeNightForDb(input(A, A));
    expect(data.datePending).toBe(false);
    expect(data.dateOptions).toEqual([]);
  });
});

describe("nightFormSchema", () => {
  it("refuse une date vide", () => {
    expect(nightFormSchema.safeParse(input("")).success).toBe(false);
  });

  it("refuse plus de six dates", () => {
    expect(nightFormSchema.safeParse(input(A, A, A, A, A, A, A)).success).toBe(
      false,
    );
  });
});
