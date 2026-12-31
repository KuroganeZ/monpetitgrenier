import { afterEach, describe, expect, it, vi } from "vitest";
import { browserUUID } from "./browser-uuid";

afterEach(() => vi.unstubAllGlobals());

describe("browserUUID on local HTTP", () => {
  it("uses only getRandomValues, applying version and variant bits", () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      bytes.fill(255);
      return bytes;
    });
    vi.stubGlobal("crypto", { getRandomValues });
    expect(browserUUID()).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(getRandomValues).toHaveBeenCalledOnce();
    expect(getRandomValues.mock.calls[0][0]).toHaveLength(16);
  });

  it("generates distinct RFC 4122 UUID v4 values", () => {
    const ids = Array.from({ length: 64 }, browserUUID);
    expect(new Set(ids).size).toBe(64);
    expect(ids.every(id => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))).toBe(true);
  });

  it("fails closed with absent or failing secure entropy", () => {
    vi.stubGlobal("crypto", {});
    expect(browserUUID).toThrow();
    vi.stubGlobal("crypto", { getRandomValues: () => { throw new Error("entropy unavailable"); } });
    expect(browserUUID).toThrow("entropy unavailable");
  });
});
