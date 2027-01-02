// Config Playwright — tests E2E des parcours critiques.
//
// GARDE-FOU : les E2E écrivent en base (join, RSVP, votes, création de
// jeux, parties). Ils exigent une base DÉDIÉE via E2E_DATABASE_URL —
// jamais la base de dev. Sans cette variable, `npm run test:e2e` refuse de
// démarrer.
//
// Lancement local :
//   1. Une base Postgres jetable, ex. :
//      docker run --rm -e POSTGRES_PASSWORD=e2e -p 5433:5432 -d postgres:16-alpine
//   2. npx playwright install chromium   (une fois)
//   3. E2E_DATABASE_URL=postgresql://postgres:e2e@localhost:5433/postgres \
//        npm run test:e2e
//
// global-setup applique les migrations et seed un owner + une soirée.
//
// ── En CI ───────────────────────────────────────────────────────────────
//
// On teste le BUILD de production, lancé exactement comme dans le
// conteneur du NAS : `node server.js` depuis la sortie standalone (et non
// `next start`, que Next déconseille avec `output: "standalone"`).
//
// Ce n'est pas du zèle : le bug du RSVP figé (cf. guest-flow.spec.ts)
// n'existait QUE dans le build de production. En dev, tout passait.
//
// Piège d'ordre : Playwright démarre `webServer` AVANT `globalSetup`. Un
// `next build` lancé ici tournerait donc sur une base pas encore migrée.
// Le workflow migre, builde et prépare le dossier standalone dans ses
// propres étapes ; `webServer` se contente de démarrer le serveur.
//
// Pour rejouer la CI en local : migrer et builder avec DATABASE_URL pointé
// sur la base jetable, copier .next/static et public/ dans
// .next/standalone/, puis `CI=1 npm run test:e2e`.

import { defineConfig, devices } from "@playwright/test";

const e2eDb = process.env.E2E_DATABASE_URL;
if (!e2eDb) {
  throw new Error(
    "E2E_DATABASE_URL manquante. Les E2E écrivent en base : fournis une base dédiée (voir l'en-tête de playwright.config.ts). Ne JAMAIS pointer la base de dev.",
  );
}

const isCI = !!process.env.CI;
const oauthProviderTest = process.env.MPG_MCP_OAUTH_PROVIDER_TEST === "1";
const port = oauthProviderTest ? 58446 : 3100;

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  // Zéro nouvel essai : un test qui passe « au deuxième coup » cache un
  // vrai problème de timing qu'on préfère voir.
  retries: 0,
  // Les parcours partagent la même base : en série, pas de course entre
  // deux tests qui lisent la même soirée.
  workers: 1,
  forbidOnly: isCI,
  reporter: isCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:" + port,
    // En cas d'échec, une trace rejouable (DOM, réseau, console) plutôt
    // qu'une capture muette.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Le service worker du mode hors ligne (build de production) reste
    // hors des parcours : ils testent le serveur, pas le cache.
    // offline-flow.spec.ts l'autorise pour lui seul.
    serviceWorkers: "block",
  },
  projects: [
    // Mobile d'abord : c'est l'usage réel, à table, téléphone en main.
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  globalSetup: "./e2e/global-setup.ts",
  webServer: {
    command: isCI
      ? "node .next/standalone/server.js"
      : "npm run dev -- --port " + port + (oauthProviderTest ? " --hostname 127.0.0.1" : ""),
    port,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      // Lus par server.js (standalone) ; sans effet sur `next dev`, qui
      // reçoit le port en argument.
      PORT: String(port),
      HOSTNAME: "localhost",
      DATABASE_URL: e2eDb,
      E2E_DATABASE_URL: e2eDb,
      // Catalogue de recette R08 : inaccessible sauf opt-in explicite sur cette base dédiée.
      MPG_COMPONENT_RECIPE: process.env.MPG_COMPONENT_RECIPE === "1" ? "1" : "",
      AUTH_SECRET: "e2e-secret-not-for-production",
      AUTH_TRUST_HOST: "true",
      ...(process.env.MPG_GRIOTTE_UNIFIED === "1" ? { AUTH_URL: "http://localhost:"+port } : {}),
      MPG_MCP_ENABLED: "true",
      // Vide exprès : les E2E ne doivent jamais appeler BoardGameGeek, même
      // si un token traîne dans le .env local.
      BGG_TOKEN: "",
      // Le scénario Griotte intercepte le flux côté navigateur ; jamais de
      // vraie requête payante, même si l'interception échoue par accident.
      ...(process.env.MPG_GRIOTTE_BOT_RECIPE === "1" ? {
        GEMINI_API_KEY: "e2e-not-real",
        GEMINI_API_URL: "http://127.0.0.1:9",
        RULES_BOT_TEXT_URL: "",
        RULES_BOT_TEXT_KEY: "",
      } : {}),
    },
  },
});
