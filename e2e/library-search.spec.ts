import { expect, test } from "@playwright/test";
import { chooseLibraryShelf, openLibraryControls } from "./helpers";
import { E2E_OWNER } from "./global-setup";

for (const viewport of [
  { width: 360, height: 800 },
  { width: 1280, height: 900 },
]) {
  test(`recherche sans retour arrière pendant la frappe (${viewport.width}px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await page.getByLabel("Email").fill(E2E_OWNER.email);
    await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.goto("/?q=E2E&players=3");

    const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    await expect(field).toHaveValue("E2E");

    // On retarde une réponse RSC qui a déjà été calculée : elle ne doit
    // pas remplacer le texte tapé pendant cette navigation.
    const intermediate = "E2E Ca";
    let ready!: () => void;
    let release!: () => void;
    const responseReady = new Promise<void>((resolve) => { ready = resolve; });
    const resumeResponse = new Promise<void>((resolve) => { release = resolve; });
    const match = (url: URL) => url.pathname === "/" && url.searchParams.get("q") === intermediate;
    await page.route(match, async (route) => {
      const response = await route.fetch();
      ready();
      await resumeResponse;
      await route.fulfill({ response });
    });
    try {
      await field.fill(intermediate);
      await responseReady;
      await field.press("End");
      await field.pressSequentially("tan");
      release();
      await expect(page).toHaveURL((u) => u.searchParams.get("q") === "E2E Catan" && u.searchParams.get("players") === "3");
      await expect(field).toHaveValue("E2E Catan");
      await expect(field).toBeFocused();
      await expect(page.locator('a[data-cover-name="E2E Catan"]')).toBeVisible();
    } finally {
      release();
      await page.unroute(match);
    }

    // Une navigation explicite reste autoritaire sur le champ. La
    // recherche fait replace, le rayon fait push : Back doit retrouver
    // la recherche précédente, Forward la nouvelle.
    await chooseLibraryShelf(page, "disponibles");
    await expect(page).toHaveURL((u) => u.searchParams.get("rayon") === "disponibles");
    await field.fill("Aucun jeu e2e recherche");
    await expect(page).toHaveURL((u) => u.searchParams.get("q") === "Aucun jeu e2e recherche");
    await page.goBack();
    await expect(field).toHaveValue("E2E Catan");
    await page.goForward();
    await expect(field).toHaveValue("Aucun jeu e2e recherche");

    await field.fill("");
    await expect(page).toHaveURL((u) => !u.searchParams.has("q") && u.searchParams.get("players") === "3");
    await expect(field).toHaveValue("");
  });
}

// Y/composant stables dès le premier caractère (la version précédente
// ne testait que q déjà actif). On retient vraiment la réponse RSC : les
// assertions couvrent le chargement, le rendu et le retour à l'accueil.
for (const viewport of [
  { width: 320, height: 800 },
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`titre et recherche immobiles au premier caractère (${viewport.width}px)`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await page.getByLabel("Email").fill(E2E_OWNER.email);
    await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.goto("/");
    const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    const title = page.getByRole("heading", { level: 1 });
    const status = page.locator("[data-library-search-status]");
    await expect(title).toHaveText("Ma ludothèque");
    await expect(field).toHaveValue("");
    await field.focus();
    // Mesures de diagnostic (les événements et les shifts bruts ne sont
    // pas un INP de terrain, ni un CLS consolidé sur une session réelle).
    await page.evaluate(() => {
      const entries: { name: string; duration: number; value?: number; hadRecentInput?: boolean; interactionId?: number }[] = [];
      const field = document.querySelector('input[type="search"]');
      const probe = { field, entries };
      Object.assign(window, { __libraryProbe: probe });
      for (const type of ["layout-shift", "event"]) {
        if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const item = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean; interactionId?: number };
            entries.push({ name: item.name, duration: item.duration, value: item.value, hadRecentInput: item.hadRecentInput, interactionId: item.interactionId });
          }
        }).observe({ type, buffered: false, ...(type === "event" ? { durationThreshold: 16 } : {}) });
      }
    });
    const initialField = await field.boundingBox();
    const initialTitle = await title.boundingBox();
    expect(initialField).not.toBeNull();
    expect(initialTitle).not.toBeNull();
    const stable = async () => {
      const currentField = await field.boundingBox();
      const currentTitle = await title.boundingBox();
      expect(currentField).not.toBeNull();
      expect(currentTitle).not.toBeNull();
      for (const k of ["x", "y", "width", "height"] as const) {
        expect(Math.abs(currentField![k] - initialField![k])).toBeLessThanOrEqual(1);
        expect(Math.abs(currentTitle![k] - initialTitle![k])).toBeLessThanOrEqual(1);
      }
      await expect(field).toBeFocused();
      expect(await field.evaluate((el) => (window as unknown as { __libraryProbe: { field: Element } }).__libraryProbe.field === el)).toBe(true);
      expect(await page.locator("[data-library-loading]").count()).toBe(0);
    };
    const match = (url: URL) => url.pathname === "/" && url.searchParams.get("q") === "E";
    let ready!: () => void;
    let release!: () => void;
    const responseReady = new Promise<void>((resolve) => { ready = resolve; });
    const resumeResponse = new Promise<void>((resolve) => { release = resolve; });
    await page.route(match, async (route) => {
      const response = await route.fetch();
      ready();
      await resumeResponse;
      await route.fulfill({ response });
    });
    try {
      await field.fill("E");
      await responseReady;
      await expect(status).toHaveText("Recherche en cours…");
      await stable();
      await field.press("End");
      await field.pressSequentially("2E Catan");
      release();
      await expect(page).toHaveURL((u) => u.searchParams.get("q") === "E2E Catan");
      await expect(page.locator('a[data-cover-name="E2E Catan"]').first()).toBeVisible();
      await expect(status).not.toHaveText("Recherche en cours…");
      await stable();
    } finally {
      release();
      await page.unroute(match);
    }
    await field.fill("Jeu absent J2 R05");
    await expect(page.getByText("Aucun jeu ne correspond", { exact: true })).toBeVisible();
    const controls = await openLibraryControls(page);
    const shelves = controls.controls.getByRole("combobox", { name: "Étagère" });
    for (const option of await shelves.locator("option").all()) expect(await option.innerText()).not.toMatch(/\d/);
    await controls.cancel();
    await field.focus();
    await stable();
    await field.fill("");
    await expect(page).toHaveURL((u) => !u.searchParams.has("q"));
    await expect(status).not.toHaveText("Recherche en cours…");
    await stable();
    const observations = await page.evaluate(() => (window as unknown as { __libraryProbe: { entries: unknown[] } }).__libraryProbe.entries);
    await testInfo.attach("library-search-performance", { body: JSON.stringify(observations, null, 2), contentType: "application/json" });
  });
}

test("les filtres annulent, valident, réinitialisent et rendent le focus sans changer de hauteur", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/?q=E2E&players=3");
  const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
  const filterTrigger = page.getByRole("button", { name: /^Filtres/ });
  const playerChip = page.getByRole("button", { name: "3 joueurs", exact: true });
  const dialog = page.getByRole("dialog", { name: "Filtres" });
  const players = dialog.locator("#filtre-players");
  const duration = dialog.locator("#filtre-duration");
  await playerChip.click();
  await expect(dialog).toBeVisible();
  await expect(players).toHaveAttribute("open", "");
  // Attendre que le panneau soit installé et le focus placé sur le titre
  // de la pastille, après la transition d'ouverture prévue par Base UI.
  await expect(players.locator("summary")).toBeFocused();
  const initialHeight = (await dialog.boundingBox())!.height;
  await duration.locator("summary").click();
  await expect(duration).toHaveAttribute("open", "");
  expect(Math.abs((await dialog.boundingBox())!.height - initialHeight)).toBeLessThanOrEqual(1);
  await players.getByRole("button", { name: "4 joueurs" }).click();
  await expect(players.getByRole("button", { name: "4 joueurs" })).toHaveAttribute("aria-pressed", "true");
  // Escape annule et rend le focus à la pastille, pas au document.
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(playerChip).toBeFocused();
  expect(new URL(page.url()).searchParams.get("players")).toBe("3");
  await filterTrigger.click();
  await expect(players.getByRole("button", { name: "3 joueurs" })).toHaveAttribute("aria-pressed", "true");
  await players.getByRole("button", { name: "4 joueurs" }).click();
  await dialog.getByRole("button", { name: "Annuler" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(filterTrigger).toBeFocused();
  expect(new URL(page.url()).searchParams.get("players")).toBe("3");
  await filterTrigger.click();
  await players.getByRole("button", { name: "4 joueurs" }).click();
  await dialog.getByRole("button", { name: /^(Voir \d+ jeux?|Aucun jeu)$/ }).click();
  await expect(page).toHaveURL((u) => u.searchParams.get("q") === "E2E" && u.searchParams.get("players") === "4");
  await expect(filterTrigger).toBeFocused();
  await filterTrigger.click();
  await expect(players.getByRole("button", { name: "4 joueurs" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Tout effacer" }).click();
  await expect(players.getByRole("button", { name: "Tous" })).toHaveAttribute("aria-pressed", "true");
  expect(new URL(page.url()).searchParams.get("players")).toBe("4");
  await dialog.getByRole("button", { name: /^(Voir \d+ jeux?|Aucun jeu)$/ }).click();
  await expect(page).toHaveURL((u) => u.searchParams.get("q") === "E2E" && !u.searchParams.has("players"));
  await expect(field).toHaveValue("E2E");
  await expect(filterTrigger).toBeFocused();
});

test("la frappe pendant la réponse d'un filtre garde celui-ci dans la dernière URL", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_OWNER.email);
  await page.getByLabel("Mot de passe").fill(E2E_OWNER.password);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await page.goto("/?q=E2E&players=3");

  const match = (url: URL) => url.pathname === "/" && url.searchParams.get("q") === "E2E" && url.searchParams.get("players") === "4";
  let ready!: () => void;
  let release!: () => void;
  const responseReady = new Promise<void>((resolve) => { ready = resolve; });
  const resumeResponse = new Promise<void>((resolve) => { release = resolve; });
  await page.route(match, async (route) => {
    const response = await route.fetch();
    ready();
    await resumeResponse;
    await route.fulfill({ response });
  });
  try {
    await page.getByRole("button", { name: /^Filtres/ }).click();
    const dialog = page.getByRole("dialog", { name: "Filtres" });
    await dialog.getByRole("button", { name: "4 joueurs" }).click();
    await dialog.getByRole("button", { name: /^(Voir \d+ jeux?|Aucun jeu)$/ }).click();
    await expect(dialog).not.toBeVisible();
    await responseReady;
    const field = page.getByRole("searchbox", { name: "Chercher dans ta ludothèque" });
    await field.fill("E2E Catan");
    // La requête du filtre reste retardée : celle de recherche doit
    // déjà emporter players=4, pas players=3 (l'URL précédente).
    await page.waitForRequest((request) => {
      const target = new URL(request.url());
      return target.pathname === "/" && target.searchParams.get("q") === "E2E Catan" && target.searchParams.get("players") === "4";
    });
    release();
    await expect(page).toHaveURL((u) => u.searchParams.get("q") === "E2E Catan" && u.searchParams.get("players") === "4");
    await expect(field).toHaveValue("E2E Catan");
    await expect(field).toBeFocused();
  } finally {
    release();
    await page.unroute(match);
  }
});
