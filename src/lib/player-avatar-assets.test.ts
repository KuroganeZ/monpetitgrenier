import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { AVATAR_IMAGES, LEGACY_AVATAR_IMAGES, avatarPngFile } from "./player-avatar";

const root = join(process.cwd(), "public");
const digest = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");

describe("collection Club 57", () => {
  it("contient vingt WebP RGBA 256px et vingt PNG RGBA 128px distincts", () => {
    const webps = new Set<string>();
    const pngs = new Set<string>();
    for (const [i, image] of AVATAR_IMAGES.entries()) {
      const webp = readFileSync(join(root, image.slice(1)));
      expect(webp.subarray(0, 4).toString()).toBe("RIFF");
      expect(webp.subarray(8, 12).toString()).toBe("WEBP");
      expect(webp.subarray(12, 16).toString()).toBe("VP8X");
      expect(webp[20]! & 0x10).toBe(0x10);
      expect(webp.readUIntLE(24, 3) + 1).toBe(256);
      expect(webp.readUIntLE(27, 3) + 1).toBe(256);
      const png = readFileSync(join(root, avatarPngFile(image)));
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      expect(png.readUInt32BE(16)).toBe(128);
      expect(png.readUInt32BE(20)).toBe(128);
      expect(png[25]).toBe(6); // RGBA
      webps.add(digest(webp));
      pngs.add(digest(png));
      // Tous les secours historiques doivent rester dans l'image Docker.
      expect(readFileSync(join(root, LEGACY_AVATAR_IMAGES[i]!.slice(1))).length).toBeGreaterThan(0);
      expect(readFileSync(join(root, avatarPngFile(LEGACY_AVATAR_IMAGES[i]!))).length).toBeGreaterThan(0);
    }
    expect(webps.size).toBe(20);
    expect(pngs.size).toBe(20);
  });
});
