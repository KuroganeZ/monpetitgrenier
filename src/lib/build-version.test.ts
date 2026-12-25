import { describe, expect, it } from "vitest";
import { resolveBuildVersion } from "./build-version";

const commit = "f17ce366acf78d6d724dfae0e6cd1969410f3849";

describe("version du build", () => {
  it("affiche uniquement un couple version et commit complet", () => {
    expect(resolveBuildVersion("v0.136", commit)).toEqual({ version: "v0.136", commit });
  });

  it.each([undefined, "", "0.1.0", "v0.0", "v0.-1", "v0.01", "v0.12x"])(
    "rejette la version %s",
    (version) => expect(resolveBuildVersion(version, commit)).toBeNull(),
  );

  it.each([undefined, "", "f17ce36", "commit", "a".repeat(41)])(
    "rejette la révision %s",
    (revision) => expect(resolveBuildVersion("v0.136", revision)).toBeNull(),
  );
});
