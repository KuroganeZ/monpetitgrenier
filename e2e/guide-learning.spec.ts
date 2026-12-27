import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { loginAsOwner, seededIds } from "./helpers";
import { E2E_OWNER, E2E_NIGHT_SHARECODE } from "./global-setup";

test("Griotte : import additif privé, configuration, matériel, choix guidés et droits isolés", async ({ page, browser }, testInfo) => {
  test.setTimeout(180_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const { nightId } = await seededIds();
  const rawGuide = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
  const pack = JSON.parse(readFileSync("e2e/fixtures/learning-pack/apprentissage.json", "utf8"));
  const guideCode = randomUUID().replace(/-/g, "").slice(0, 12);
  const libraryCode = randomUUID().replace(/-/g, "").slice(0, 12);
  const game = await db.game.create({ data: {
    name: "Port fictif R13", slug: randomUUID(), minPlayers: 2, maxPlayers: 3,
    rulesGuide: { create: { content: rawGuide, guestShareCode: guideCode, guestEtapes: ["c1"] } },
  } });
  const proposed = await db.nightGame.create({ data: { gameId: game.id, nightId } });
  const participant = await db.participant.create({ data: { nightId, name: "R13 invité", cookieId: randomUUID(), rsvp: "YES" } });
  const assetsDir = process.env.RULEBOOKS_DIR ?? path.resolve(process.env.CI ? ".next/standalone" : ".", ".rulebooks");
  const assetPath = (assetId: string) => path.join(assetsDir, "guide-" + createHash("sha256").update(JSON.stringify([game.id, pack.version, assetId])).digest("hex") + ".webp");
  const cliMode = (mode: string, ...args: string[]) => JSON.parse(execFileSync(process.execPath, [
    "--conditions=react-server", "--import", "tsx", "scripts/import-guide-learning.ts",
    game.id, mode, ...args,
  ], { encoding: "utf8", env: { ...process.env, DATABASE_URL: process.env.E2E_DATABASE_URL!, RULEBOOKS_DIR: assetsDir } }));
  const cli = (...args: string[]) => cliMode("e2e/fixtures/learning-pack", ...args);
  const base = `/library/${game.id}/guide`;
  const route = (prefix: string, version = pack.version, asset = "port") => `${prefix}/visuels/${version}/${asset}`;
  const guest = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    await loginAsOwner(page);
    async function importOrdinary(payload: typeof rawGuide, expectedError?: string) {
      await page.goto(base + "/importer");
      const input = page.getByLabel("Fichier du guide (JSON)");
      await expect(async () => {
        await input.setInputFiles([]);
        await input.setInputFiles({ name: "guide.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(payload)) });
        await expect(page.getByText(`Guide valide : ${payload.jeu.nom}`)).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 30_000 });
      await page.getByRole("button", { name: "Remplacer le guide actuel" }).click();
      if (expectedError) {
        await expect(page.getByText(expectedError, { exact: true })).toBeVisible();
        await expect(page).toHaveURL(new RegExp(base + "/importer$"));
      } else await page.waitForURL(new RegExp(base + "$"));
    }
    const blockedPack = "Le parcours pédagogique privé ne peut être importé ou modifié que par le CLI avec manifeste vérifié.";
    await importOrdinary({ ...rawGuide, apprentissageV1: pack }, blockedPack);
    const dry = cli();
    expect(dry).toMatchObject({ applique: false, identityMatches: true, configurations: 2, visuels: 2 });
    expect((await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } })).content).toEqual(rawGuide);
    const approved = ["--expect-guide=" + dry.guideSha256, "--expect-pack=" + dry.packSha256, "--expect-manifest=" + dry.manifestSha256, "--expect-revision=" + dry.revision];
    expect(() => cli("--apply", ...approved.slice(1))).toThrow();
    // Un fichier final préexistant différent n'est jamais écrasé.
    await mkdir(assetsDir, { recursive: true });
    const conflict = Buffer.from("webp final différent");
    await writeFile(assetPath("port"), conflict, { flag: "wx" });
    expect(() => cli("--apply", ...approved)).toThrow();
    expect(readFileSync(assetPath("port"))).toEqual(conflict);
    expect((await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } })).content).toEqual(rawGuide);
    await rm(assetPath("port"));
    expect(cli("--apply", ...approved)).toMatchObject({ applique: true });
    const after = await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } });
    expect(after.content).toEqual({ ...rawGuide, apprentissageV1: pack });
    expect(after.guestEtapes).toEqual(["c1"]);
    expect(after.guestShareCode).toBe(guideCode);
    const savedImage = readFileSync(assetPath("port"));
    const revised = { ...rawGuide, version: "1.1", jeu: { ...rawGuide.jeu, editionConnue: "EDITION FICTIVE POUR LES TESTS" } };
    await importOrdinary(revised);
    const afterRevision = await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } });
    expect(afterRevision.content).toMatchObject({ ...revised, apprentissageV1: pack });
    expect(afterRevision.guestEtapes).toEqual(["c1"]);
    expect(afterRevision.guestShareCode).toBe(guideCode);
    expect(readFileSync(assetPath("port"))).toEqual(savedImage);
    await importOrdinary({ ...revised, apprentissageV1: pack });
    const changedPack = { ...pack, version: "factice" };
    await importOrdinary({ ...revised, apprentissageV1: changedPack }, blockedPack);
    await importOrdinary({ ...revised, jeu: { ...revised.jeu, editionConnue: "Autre édition" } }, "Jeu ou édition différent du parcours installé. Détacher explicitement le parcours privé avant cette réimportation.");
    expect((await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } })).content).toMatchObject({ ...revised, apprentissageV1: pack });
    await db.user.update({ where: { id: owner.id }, data: { libraryShareCode: libraryCode } });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/library/${game.id}`);
    await page.getByRole("link", { name: "Apprendre avec Griotte" }).click();
    await expect(page).toHaveURL(new RegExp(`${base}/decouvrir$`));
    await expect(page.getByRole("heading", { name: /Préparons Port fictif R13/ })).toBeVisible();
    await page.getByRole("button", { name: "2", exact: true }).click();
    await page.getByRole("button", { name: "Sortir le matériel" }).click();
    await expect(page.getByText("2 navires", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sortons le matériel" })).toBeFocused();
    await expect(page.getByText("Schéma indicatif · détails en zoom").first()).toBeVisible();
    await expect(page.getByText("0 / 2 groupes prêts")).toBeVisible();
    const navires = page.getByRole("checkbox", { name: "Matériel prêt : Navires" });
    await navires.check();
    await expect(page.getByText("1 / 2 groupes prêts")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("materiel-390.png"), animations: "disabled" });

    for (const [width, height] of [[320, 671], [1440, 900]]) {
      await page.setViewportSize({ width, height });
      const thumbnail = page.getByRole("button", { name: "Agrandir : Navires" });
      await thumbnail.click();
      const gallery = page.getByRole("dialog", { name: "Navires" });
      await expect(gallery).toBeVisible();
      const images = gallery.locator("img");
      await expect(images).toHaveCount(2);
      await expect.poll(() => images.first().evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(300);
      const bounds = await images.first().boundingBox();
      expect(bounds!.width).toBeLessThanOrEqual(300);
      expect(bounds!.height).toBeLessThanOrEqual(160);
      if (width === 1440) expect(Math.round(bounds!.width)).toBe(300);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      expect(await gallery.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: testInfo.outputPath(`galerie-${width}.png`), animations: "disabled" });
      await page.keyboard.press("Escape");
      await expect(gallery).toBeHidden();
      await expect(thumbnail).toBeFocused();
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await expect(navires).toBeChecked();
    await page.getByRole("button", { name: "Passer aux étapes" }).click();
    await expect(page.getByRole("heading", { name: "Choisir la bonne action" })).toBeVisible();
    const progress = page.getByRole("progressbar", { name: "Étapes terminées" });
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await page.locator("#learning-mobile-index > summary").click();
    await page.locator("#learning-mobile-index").getByRole("button", { name: /Compter les points/ }).click();
    await expect(page.getByRole("heading", { name: "Compter les points" })).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await page.getByRole("button", { name: "Précédent" }).click();
    await page.getByRole("button", { name: "Mouiller au large" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Pas tout à fait" })).toContainText("Le navire reste au large.");
    await expect(page.getByRole("button", { name: "Étape suivante" })).toBeDisabled();
    await expect(page.getByRole("status").filter({ hasText: "Pas tout à fait" }).locator('img[data-mascot-state="verifier"][src*="/mascotte/club57/verifier.webp"]')).toBeVisible();
    await page.getByRole("button", { name: "Amarrer au port" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Bien joué" })).toContainText("Le navire est au port.");
    const successMascot = page.getByRole("status").filter({ hasText: "Bien joué" }).locator('img[data-mascot-state="reussir"]');
    await expect(successMascot).toBeVisible();
    await expect(successMascot).toHaveAttribute("src", "/mascotte/club57/reussir.webp");
    expect(await successMascot.evaluate(el => getComputedStyle(el).animationName)).toBe("none");
    expect(await successMascot.evaluate(el => el.getBoundingClientRect().width)).toBe(96);
    await expect(page.getByRole("status").filter({ hasText: "Bien joué" }).getByText("Le navire est au port.", { exact: true })).toHaveCount(1);
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await page.screenshot({ path: testInfo.outputPath("feedback-390.png"), animations: "disabled" });
    await page.getByRole("button", { name: "Étape suivante" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", "1");

    const materialButton = page.getByRole("button", { name: /^Matériel ·/ });
    await materialButton.click();
    const material = page.getByRole("dialog", { name: "Matériel de cette configuration" });
    await expect(material).toBeVisible();
    await expect(material.getByRole("checkbox", { name: "Matériel prêt : Navires" })).toBeChecked();
    await material.getByRole("button", { name: "Agrandir : Navires" }).click();
    await expect(page.getByRole("dialog", { name: "Navires" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(material.getByRole("button", { name: "Agrandir : Navires" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(material).toBeHidden();
    await expect(materialButton).toBeFocused();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Compter les points" })).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "1");

    await page.getByRole("button", { name: "Changer", exact: true }).click();
    await expect(page.getByRole("heading", { name: /Préparons Port fictif R13/ })).toBeFocused();
    await page.getByRole("button", { name: "Annuler", exact: true }).click();
    await expect(page.getByRole("button", { name: "Changer", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Changer", exact: true }).click();
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.getByRole("button", { name: "Sortir le matériel" }).click();
    await expect(page.getByText("3 navires", { exact: true })).toBeVisible();
    await expect(navires).not.toBeChecked();
    await page.getByRole("button", { name: "Changer", exact: true }).click();
    await page.getByRole("button", { name: "2", exact: true }).click();
    await page.getByRole("button", { name: "Sortir le matériel" }).click();
    await expect(progress).toHaveAttribute("aria-valuenow", "1");
    await page.setViewportSize({ width: 1440, height: 900 });
    const aside = page.locator("aside").filter({ has: page.getByRole("heading", { name: "Index des étapes" }) });
    const lesson = page.getByRole("region", { name: "Étape du parcours" });
    expect((await aside.boundingBox())!.x).toBeLessThan((await lesson.boundingBox())!.x);
    await page.screenshot({ path: testInfo.outputPath("etapes-1440.png"), animations: "disabled" });

    // Sur mobile, la réussite doit apparaître dans la fenêtre visible, et
    // non derrière le haut de l'étape que le bouton vient de valider.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Valider cette étape" }).click();
    const completion = page.getByRole("heading", { name: "Parcours terminé !" });
    await expect(completion).toBeFocused();
    await expect(completion).toBeInViewport();
    await expect(progress).toHaveAttribute("aria-valuenow", "2");
    await expect(page.getByRole("button", { name: "Valider cette étape" })).toHaveCount(0);
    const learned = await page.evaluate(() => JSON.stringify(
      Object.entries(localStorage).filter(([key]) => key.startsWith("mpg-apprentissage:")),
    ));
    const completedLink = lesson.getByRole("link", { name: "Retour aux règles" });
    await completedLink.click();
    await expect(page).toHaveURL(base + "#consulter");
    await page.goto(base + "/decouvrir");
    await expect(completion).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "2");
    await page.reload();
    await expect(completion).toBeVisible();
    expect(await page.evaluate(() => JSON.stringify(
      Object.entries(localStorage).filter(([key]) => key.startsWith("mpg-apprentissage:")),
    ))).toBe(learned);
    await expect(page.getByRole("button", { name: /Dire à l.hôte/ })).toHaveCount(0);

    // Owner et trois audiences existantes : mêmes règles d'accès que leurs guides.
    const response = await page.request.get(route(base));
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/webp");
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect((await guest.request.get(route(base), { maxRedirects: 0 })).status()).not.toBe(200);
    const nightBase = `/n/${E2E_NIGHT_SHARECODE}/jeux/${game.id}/guide`;
    const libraryBase = `/l/${libraryCode}/jeux/${game.id}/guide`;
    const shareBase = `/g/${guideCode}/regles`;
    for (const prefix of [nightBase, libraryBase, shareBase]) {
      expect((await guest.request.get(route(prefix))).status()).toBe(200);
      expect((await guest.request.get(route(prefix, "autre-version"))).status()).toBe(404);
      expect((await guest.request.get(route(prefix, pack.version, "inconnu"))).status()).toBe(404);
    }
    const friend = await guest.newPage();
    await friend.goto(nightBase + "/decouvrir");
    await friend.getByRole("button", { name: "2", exact: true }).click();
    await friend.getByRole("button", { name: "Sortir le matériel" }).click();
    await expect(friend.getByRole("checkbox", { name: "Matériel prêt : Navires" })).not.toBeChecked();
    await friend.getByRole("button", { name: "Passer aux étapes" }).click();
    await friend.getByRole("button", { name: "Amarrer au port" }).click();
    await friend.getByRole("button", { name: "Étape suivante" }).click();
    await friend.setViewportSize({ width: 320, height: 671 });
    await friend.getByRole("button", { name: "Valider cette étape" }).click();
    const guestCompletion = friend.getByRole("heading", { name: "Parcours terminé !" });
    await expect(guestCompletion).toBeFocused();
    await expect(guestCompletion).toBeInViewport();
    await expect(friend.getByRole("button", { name: "Valider cette étape" })).toHaveCount(0);
    await friend.reload();
    await expect(guestCompletion).toBeVisible();
    await expect(friend.getByRole("progressbar", { name: "Étapes terminées" })).toHaveAttribute("aria-valuenow", "2");
    await expect(friend.getByRole("button", { name: /Dire à l.hôte/ })).toHaveCount(0);
    // L'inscription rend l'action disponible, sans enregistrer automatiquement.
    await guest.addCookies([{ name: `mpg_pid_${E2E_NIGHT_SHARECODE}`, value: participant.cookieId, url: testInfo.project.use.baseURL! }]);
    await friend.reload();
    const acknowledge = friend.getByRole("button", { name: /Dire à l.hôte que je connais les règles/ });
    await expect(acknowledge).toBeVisible();
    expect(await db.nightGameKnown.count({ where: { nightGameId: proposed.id, participantId: participant.id } })).toBe(0);
    await acknowledge.click();
    await expect(friend.getByText("L’hôte sait que tu connais les règles.").or(friend.getByText("L'hôte sait que tu connais les règles."))).toBeVisible();
    expect(await db.nightGameKnown.count({ where: { nightGameId: proposed.id, participantId: participant.id } })).toBe(1);
    await friend.reload();
    await expect(friend.getByText(/hôte sait que tu connais les règles/)).toBeVisible();
    expect((await guest.request.get(route("/n/lien-inconnu/jeux/" + game.id + "/guide"))).status()).toBe(404);
    await db.user.update({ where: { id: owner.id }, data: { libraryShareCode: null } });
    expect((await guest.request.get(route(libraryBase))).status()).toBe(404);
    await db.rulesGuide.update({ where: { gameId: game.id }, data: { guestShareCode: null } });
    expect((await guest.request.get(route(shareBase))).status()).toBe(404);
    const detachDry = cliMode("--detach");
    expect(detachDry).toMatchObject({ detache: false, version: pack.version });
    expect(() => cliMode("--detach", "--apply", "--expect-guide=" + detachDry.guideSha256)).toThrow();
    expect(cliMode("--detach", "--apply", "--expect-guide=" + detachDry.guideSha256, "--expect-revision=" + detachDry.revision, "--confirm-target=" + detachDry.confirmTarget)).toMatchObject({ detache: true });
    expect((await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } })).content).not.toHaveProperty("apprentissageV1");
    expect((await page.request.get(route(base))).status()).toBe(404);
    expect(readFileSync(assetPath("port"))).toEqual(savedImage);
    await importOrdinary({ ...revised, jeu: { ...revised.jeu, editionConnue: "Autre édition" } });
  } finally {
    await guest.close();
    await db.user.update({ where: { id: owner.id }, data: { libraryShareCode: owner.libraryShareCode } });
    await db.participant.delete({ where: { id: participant.id } });
    await db.nightGame.delete({ where: { id: proposed.id } });
    await db.game.delete({ where: { id: game.id } });
    await Promise.all(["port", "navire"].map(id => rm(assetPath(id), { force: true })));
    await db.$disconnect();
  }
});

test("Griotte : la dernière étape ne valide pas les étapes sautées ni un exercice incorrect", async ({ page }) => {
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const rawGuide = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
  const pack = JSON.parse(readFileSync("e2e/fixtures/learning-pack/apprentissage.json", "utf8"));
  const config = pack.configurations[0];
  // Fixture atomique et fictive : placer un exercice à la dernière étape.
  config.etapes[1].exercice = structuredClone(config.etapes[0].exercice);
  const game = await db.game.create({ data: {
    name: "Port fictif fin de parcours", slug: randomUUID(), minPlayers: 2, maxPlayers: 3,
    rulesGuide: { create: { content: { ...rawGuide, apprentissageV1: pack } } },
  } });
  try {
    await loginAsOwner(page);
    await page.setViewportSize({ width: 320, height: 671 });
    await page.goto(`/library/${game.id}/guide/decouvrir`);
    await page.getByRole("button", { name: "2", exact: true }).click();
    await page.getByRole("button", { name: "Sortir le matériel" }).click();
    await page.getByRole("button", { name: "Passer aux étapes" }).click();
    await page.locator("#learning-mobile-index > summary").click();
    await page.locator("#learning-mobile-index").getByRole("button", { name: /Compter les points/ }).click();
    const validate = page.getByRole("button", { name: "Valider cette étape" });
    const completion = page.getByRole("heading", { name: "Parcours terminé !" });
    const progress = page.getByRole("progressbar", { name: "Étapes terminées" });
    await expect(validate).toBeDisabled();
    await page.getByRole("button", { name: "Mouiller au large" }).click();
    await expect(validate).toBeDisabled();
    await expect(completion).toHaveCount(0);
    await expect(progress).toHaveAttribute("aria-valuenow", "0");
    await page.getByRole("button", { name: "Amarrer au port" }).click();
    await validate.click();
    await expect(page.getByRole("heading", { name: "Choisir la bonne action" })).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "1");
    await expect(completion).toHaveCount(0);
    await page.getByRole("button", { name: "Amarrer au port" }).click();
    // Deux clics dans le même tour de la boucle ne rejouent pas la fin.
    await page.getByRole("button", { name: "Étape suivante" }).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await expect(completion).toBeFocused();
    await expect(completion).toBeInViewport();
    await expect(progress).toHaveAttribute("aria-valuenow", "2");
    await expect(validate).toHaveCount(0);
    await page.reload();
    await expect(completion).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", "2");
  } finally {
    await db.game.delete({ where: { id: game.id } });
    await db.$disconnect();
  }
});
