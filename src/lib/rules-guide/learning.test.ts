import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { guideLearningSchema, learningManifestSchema } from "@/lib/validation/guide-learning";
import { rulesGuideSchema } from "@/lib/validation/rules-guide";
import { EMPTY_LEARNING, finishLearningStep, learningAssetHref, learningKey, learningVisuals, parseLearningProgress } from "./learning";
import { webpDimensions } from "./webp";

const folder = "e2e/fixtures/learning-pack";
const rawPack = JSON.parse(readFileSync(folder + "/apprentissage.json", "utf8"));
const pack = guideLearningSchema.parse(rawPack);
const config = pack.configurations[0];

describe("supplément pédagogique facultatif", () => {
  it("conserve un ancien guide sans pack et accepte les données typées en plus", () => {
    const raw = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
    const old = rulesGuideSchema.parse(raw);
    expect(old.apprentissageV1).toBeUndefined();
    const next = rulesGuideSchema.parse({ ...raw, apprentissageV1: rawPack });
    expect(next.fiches).toEqual(old.fiches);
    expect(next.lexique).toEqual(old.lexique);
    expect(next.apprentissageV1).toEqual(pack);
  });
  it("refuse identifiants dupliqués, matériel inconnu, réponses ambiguës, URL non HTTPS et dimensions contradictoires", () => {
    const cases = [
      (p: typeof rawPack) => p.configurations.push(p.configurations[0]),
      (p: typeof rawPack) => p.configurations[0].etapes[0].materiel = ["inconnu"],
      (p: typeof rawPack) => p.configurations[0].etapes[0].exercice.choix[0].correct = true,
      (p: typeof rawPack) => p.configurations[0].materiel[0].refs[0].url = "javascript:alert(1)",
      (p: typeof rawPack) => p.configurations[0].materiel[0].visuels[0].largeur = 42,
    ];
    for (const mutate of cases) {
      const bad = structuredClone(rawPack); mutate(bad);
      expect(guideLearningSchema.safeParse(bad).success).toBe(false);
    }
    const manifest = JSON.parse(readFileSync(folder + "/manifest.json", "utf8"));
    expect(learningManifestSchema.safeParse(manifest).success).toBe(true);
    manifest.assets[0].file = "../secret.webp";
    expect(learningManifestSchema.safeParse(manifest).success).toBe(false);
  });
});

describe("progression isolée et explicite", () => {
  it("ne valide ni saut d'index ni réponse fausse ; valide une réponse correcte après confirmation", () => {
    const skipped = { ...EMPTY_LEARNING, active: "compter", started: true };
    expect(skipped.completed).toEqual([]);
    const wrong = { ...skipped, answers: { mouillage: "mouiller" } };
    expect(finishLearningStep(wrong, config, "mouillage")).toEqual(wrong);
    const right = { ...wrong, answers: { mouillage: "amarrer" } };
    const next = finishLearningStep(right, config, "mouillage");
    expect(next.completed).toEqual(["mouillage"]);
    expect(next.active).toBe("compter");
    expect(finishLearningStep(next, config, "compter").completed).toEqual(["mouillage", "compter"]);
  });
  it("ne confond jamais une configuration nommée selection avec le choix de configuration", () => {
    const source = structuredClone(rawPack);
    source.configurations[0].id = "selection";
    expect(guideLearningSchema.safeParse(source).success).toBe(true);
    const base = "/library/i/guide";
    const selectionKey = learningKey(base, "v1");
    const progressKey = learningKey(base, "v1", "selection");
    expect(selectionKey).not.toBe(progressKey);
    const storage = new Map([[selectionKey, "selection"], [progressKey, JSON.stringify(EMPTY_LEARNING)]]);
    expect(storage.get(selectionKey)).toBe("selection");
    expect(parseLearningProgress(storage.get(progressKey)!, config)).toEqual(EMPTY_LEARNING);
  });
  it("écarte données locales invalides et distingue chaque audience, version et configuration", () => {
    const invalid = JSON.stringify({ checked: ["navires", "x", "navires"], completed: ["mouillage", "x"], active: "x", answers: { mouillage: "mouiller" }, started: true });
    expect(parseLearningProgress(invalid, config)).toEqual({ checked: ["navires"], completed: [], active: null, answers: { mouillage: "mouiller" }, started: true });
    const keys = [learningKey("/library/i/guide", "v1", "2-ports"), learningKey("/library/i/guide", "v1", "3-ports"), learningKey("/library/i/guide", "v2", "2-ports"), learningKey("/g/code/regles", "v1", "2-ports")];
    expect(new Set(keys).size).toBe(keys.length);
    expect(learningAssetHref("/g/code/regles", "v1", "port")).toBe("/g/code/regles/visuels/v1/port");
  });
});

describe("images WebP privées", () => {
  it("vérifie les dimensions natives et refuse un faux format ou une troncature", () => {
    for (const [id, v] of learningVisuals(pack)) {
      const bytes = readFileSync(folder + "/assets/" + id + ".webp");
      expect(webpDimensions(bytes)).toEqual({ width: v.largeur, height: v.hauteur });
      expect(webpDimensions(bytes.subarray(0, 25))).toBeNull();
    }
    expect(webpDimensions(Buffer.from("<svg onload='alert(1)'>"))).toBeNull();
  });
});
