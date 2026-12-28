import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { loginAsOwner, seededIds } from "./helpers";
import { E2E_NIGHT_SHARECODE } from "./global-setup";

// Guide entièrement fictif : un camp de base avec plus de quatre fiches,
// un autre camp de base et une faction d'extension hors contexte.
test("R32 : faction prioritaire, choix, modification, contexte et persistance", async ({ page, context, browser }, testInfo) => {
  test.setTimeout(180_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const { nightId } = await seededIds();
  const raw = JSON.parse(readFileSync("e2e/fixtures/guide-v2.json", "utf8"));
  const extraFaction = "camp-archipel";
  raw.categories.push({ id: extraFaction, module: "haute-mer", titre: "Archipel des gardiens de l'horizon", faction: true, couleur: "#267a75" });
  for (let i = 1; i <= 5; i++) raw.fiches.push({ id: `corail-${i}`, titre: `Corail — Règle fictive ${i}`, cat: "camp-corail", essentiel: [{ t: "p", x: `Exemple de recette fictif ${i}.` }], ...(i === 1 ? { joueurs: [1] } : {}) });
  raw.fiches.push({ id: "archipel-presentation", titre: "Archipel — Présentation", cat: extraFaction, essentiel: [{ t: "p", x: "Exemple de recette fictif." }] });
  const game = await db.game.create({ data: { name: "Archipel de recette", slug: randomUUID(), minPlayers: 1, maxPlayers: 4, rulesGuide: { create: { content: raw } } } });
  const symmetric = await db.game.create({ data: { name: "Verger de recette", slug: randomUUID(), minPlayers: 1, maxPlayers: 4, rulesGuide: { create: { content: JSON.parse(readFileSync("e2e/fixtures/guide-exemple.json", "utf8")) } } } });
  const nightGame = await db.nightGame.create({ data: { gameId: game.id, nightId } });
  const base = `/library/${game.id}/guide`;
  const guestBase = `/n/${E2E_NIGHT_SHARECODE}/jeux/${game.id}/guide`;
  const key = `mpg-guide-faction:${base}`;
  const guestKey = `mpg-guide-faction:${guestBase}`;
  const faction = page.getByRole("region", { name: "Ma faction", exact: true });
  const settings = page.getByRole("region", { name: "Ma partie", exact: true });
  const quick = page.getByRole("region", { name: "Accès rapides", exact: true });
  const shell = page.locator("[data-guide-shell=partie]");
  const corail = faction.getByRole("button", { name: /Corail/ });
  const ecume = faction.getByRole("button", { name: /Écume/ });
  const archipel = faction.getByRole("button", { name: /Archipel des gardiens/ });
  const modify = faction.getByRole("button", { name: "Modifier ma faction" });
  const noOverflow = async () => await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  const audit = async () => {
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(violations, JSON.stringify(violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([]);
  };
  const guest = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    await loginAsOwner(page);
    await context.addCookies([{ name: "mpg_theme", value: "system", url: testInfo.project.use.baseURL! }]);
    await page.goto(`${base}/partie`);
    await expect(settings).toBeVisible();
    await settings.getByRole("button", { name: /Ma partie/ }).click();
    const sheet = page.getByRole("dialog", { name: "Ta partie" });
    await sheet.getByRole("group", { name: "Nombre de joueurs" }).getByRole("button", { name: "2", exact: true }).click();
    await sheet.getByRole("button", { name: "Voir mes règles" }).click();
    await expect(sheet).toBeHidden();
    await expect(archipel).toContainText("Hors partie");
    // Une ancienne valeur devenue inconnue ne casse pas l'affichage.
    await page.evaluate(k => localStorage.setItem(k, "faction-disparue"), key);
    await page.reload();
    await expect(faction).toHaveAttribute("data-faction-mode", "choose");

    for (const [width, height] of [[320, 680], [390, 844], [1440, 1000]]) {
      await page.setViewportSize({ width, height });
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto(`${base}/partie`);
        await expect(faction).toHaveAttribute("data-faction-mode", "choose");
        await expect(corail).toBeVisible(); await expect(ecume).toBeVisible(); await expect(archipel).toBeVisible();
        const panelBox = await faction.boundingBox(), shellBox = await shell.boundingBox(), settingsBox = await settings.boundingBox(), quickBox = await quick.boundingBox();
        expect(panelBox && shellBox && settingsBox && quickBox).toBeTruthy();
        expect(panelBox!.width).toBeCloseTo(shellBox!.width, 0);
        expect(panelBox!.x).toBeCloseTo(shellBox!.x, 0);
        expect(panelBox!.y).toBeGreaterThanOrEqual(settingsBox!.y + settingsBox!.height);
        expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(quickBox!.y + 1);
        await noOverflow();
        if (width === 390 || width === 1440) await audit();
        await faction.screenshot({ path: testInfo.outputPath(`factions-choix-${width}-${colorScheme}.png`), animations: "disabled" });
        await corail.focus(); await corail.press("Enter");
        await expect(faction).toHaveAttribute("data-faction-mode", "active");
        await expect(faction.locator("[data-active-faction]")).toHaveText("Corail");
        await expect(modify).toBeFocused();
        await expect(faction.getByRole("link", { name: "Corail — Présentation" })).toBeVisible();
        await expect(faction.getByRole("link", { name: /Corail — Règle fictive 1/ })).toBeHidden();
        await expect(faction.getByText("6 fiches · 5 pour cette partie")).toBeVisible();
        expect(await page.evaluate(k => localStorage.getItem(k), key)).toBe("camp-corail");
        await noOverflow();
        if (width === 390 || width === 1440) await audit();
        await faction.screenshot({ path: testInfo.outputPath(`factions-active-${width}-${colorScheme}.png`), animations: "disabled" });
        await faction.getByText("Voir les 2 autres fiches", { exact: true }).click();
        const outside = faction.getByRole("link", { name: /Corail — Règle fictive 1/ });
        await expect(outside).toBeVisible();
        await expect(outside).toContainText("Hors partie");
        await expect(outside).toHaveAttribute("href", /depuis=partie/);
        await modify.click();
        await expect(corail).toBeFocused();
        await expect(corail).toHaveAttribute("aria-pressed", "true");
        await expect(ecume).toHaveAttribute("aria-pressed", "false");
        await faction.getByRole("button", { name: "Annuler" }).click();
        await expect(modify).toBeFocused();
        await expect(faction.locator("[data-active-faction]")).toHaveText("Corail");
        await modify.click();
        await faction.getByRole("button", { name: "Effacer mon choix" }).click();
        await expect(corail).toBeFocused();
        expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull();
      }
    }

    await archipel.click();
    await expect(faction.locator("[data-active-faction]")).toHaveText("Archipel des gardiens de l'horizon");
    const archipelFiche = faction.getByRole("link", { name: /Archipel — Présentation/ });
    await expect(archipelFiche).toContainText("Hors partie");
    await settings.getByRole("button", { name: /Ma partie/ }).click();
    await settings.getByRole("group", { name: "Modules sortis" }).getByRole("button", { name: "Haute Mer" }).click();
    await expect(archipelFiche).not.toContainText("Hors partie");
    await expect(faction.locator("[data-active-faction]")).toHaveText("Archipel des gardiens de l'horizon");
    await modify.click();
    await ecume.focus(); await ecume.press("Space");
    await expect(faction.locator("[data-active-faction]")).toHaveText("Écume");
    await page.reload();
    await expect(faction.locator("[data-active-faction]")).toHaveText("Écume");
    // Un autre onglet utilise la même préférence, sans écraser un choix local.
    const peer = await context.newPage();
    try {
      await peer.goto(`${base}/partie`);
      const peerFaction = peer.getByRole("region", { name: "Ma faction", exact: true });
      await expect(peerFaction.locator("[data-active-faction]")).toHaveText("Écume");
      await peerFaction.getByRole("button", { name: "Modifier ma faction" }).click();
      await peerFaction.getByRole("button", { name: /Corail/ }).click();
      await expect(faction.locator("[data-active-faction]")).toHaveText("Corail");
      await modify.click(); await ecume.click();
      await expect(peerFaction.locator("[data-active-faction]")).toHaveText("Écume");
    } finally { await peer.close(); }
    // Les fiches s'ouvrent avec le retour En partie, la sélection persiste.
    await faction.getByRole("link", { name: "Écume — Présentation" }).click();
    await expect(page).toHaveURL(/depuis=partie/);
    await expect(page.getByRole("heading", { level: 1, name: "Écume — Présentation" })).toBeVisible();
    await page.goto(`${base}/partie`);
    await expect(faction.locator("[data-active-faction]")).toHaveText("Écume");
    // Recherche globale et autres modes ne sont pas filtrés par la faction.
    await page.getByRole("searchbox", { name: "Rechercher dans le guide" }).fill("Amarrer");
    await page.getByRole("button", { name: "Chercher" }).click();
    await expect(page).toHaveURL(/q=Amarrer/);
    await expect(page.getByRole("link", { name: /Amarrer un navire/ }).first()).toBeVisible();
    await page.goto(base);
    await expect(faction).toHaveCount(0);
    await page.goto(`${base}/decouvrir`);
    await expect(faction).toHaveCount(0);
    await page.goto(`/library/${symmetric.id}/guide/partie`);
    await expect(faction).toHaveCount(0);
    await expect(quick.getByRole("link", { name: "Mon tour" })).toBeVisible();
    await page.goto(`${base}/partie`);
    await expect(faction.locator("[data-active-faction]")).toHaveText("Écume");

    // Invité : mêmes fiches avec URL d'invité, sans compte/commande owner.
    // Le navigateur d'un invité n'hérite pas du choix du propriétaire.
    const guestPage = await guest.newPage();
    await guestPage.setViewportSize({ width: 390, height: 844 });
    await guestPage.goto(`${guestBase}/partie`);
    const guestFaction = guestPage.getByRole("region", { name: "Ma faction", exact: true });
    await expect(guestFaction).toHaveAttribute("data-faction-mode", "choose");
    await guestFaction.getByRole("button", { name: /Corail/ }).click();
    await expect(guestFaction.locator("[data-active-faction]")).toHaveText("Corail");
    await expect(guestFaction.getByRole("link", { name: "Corail — Présentation" })).toHaveAttribute("href", `${guestBase}/fiche/corail-presentation?depuis=partie`);
    expect(await guestPage.evaluate(k => localStorage.getItem(k), guestKey)).toBe("camp-corail");
    expect(await guestPage.evaluate(k => localStorage.getItem(k), key)).toBeNull();
    await guestPage.reload();
    await expect(guestFaction.locator("[data-active-faction]")).toHaveText("Corail");
    await expect(guestPage.getByRole("link", { name: /Demander à Griotte/ })).toHaveCount(0);
    await guestFaction.getByRole("link", { name: "Corail — Présentation" }).click();
    await expect(guestPage.getByRole("heading", { level: 1, name: "Corail — Présentation" })).toBeVisible();
    await expect(page.locator("[data-active-faction]")).toHaveText("Écume");
    // Si le navigateur interdit localStorage, la consultation reste utilisable.
    const blocked = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    try {
      await blocked.addInitScript(k => {
        const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
        Storage.prototype.getItem = function (name) { if (name === k) throw new DOMException("Stockage bloqué", "SecurityError"); return get.call(this, name); };
        Storage.prototype.setItem = function (name, value) { if (name === k) throw new DOMException("Stockage bloqué", "SecurityError"); return set.call(this, name, value); };
      }, guestKey);
      const blockedPage = await blocked.newPage();
      await blockedPage.goto(`${guestBase}/partie`);
      const localFaction = blockedPage.getByRole("region", { name: "Ma faction", exact: true });
      await localFaction.getByRole("button", { name: /Corail/ }).click();
      await expect(localFaction.locator("[data-active-faction]")).toHaveText("Corail");
      await localFaction.getByRole("button", { name: "Modifier ma faction" }).click();
      await localFaction.getByRole("button", { name: /Écume/ }).click();
      await expect(localFaction.locator("[data-active-faction]")).toHaveText("Écume");
      await blockedPage.reload();
      await expect(localFaction).toHaveAttribute("data-faction-mode", "choose");
    } finally { await blocked.close(); }
    expect((await db.rulesGuide.findUniqueOrThrow({ where: { gameId: game.id } })).content).toEqual(raw);
  } finally {
    await guest.close();
    await db.nightGame.delete({ where: { id: nightGame.id } });
    await db.game.deleteMany({ where: { id: { in: [game.id, symmetric.id] } } });
    await db.$disconnect();
  }
});
