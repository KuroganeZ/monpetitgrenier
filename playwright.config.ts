// Config Playwright — tests E2E des 2 parcours critiques.
//
// GARDE-FOU : les E2E écrivent en base (join, RSVP, votes, création de
// jeux). Ils exigent une base DÉDIÉE via E2E_DATABASE_URL — jamais la base
// de dev. Sans cette variable, `npm run test:e2e` refuse de démarrer.
//
// Lancement local :
//   1. Une base Postgres jetable, ex. :
//      docker run --rm -e POSTGRES_PASSWORD=e2e -p 5433:5432 -d postgres:16-alpine
//   2. npx playwright install chromium   (une fois)
//   3. E2E_DATABASE_URL=postgresql://postgres:e2e@localhost:5433/postgres \
//        npm run test:e2e
//
// global-setup applique les migrations et seed un owner + une soirée.

import { defineConfig } from "@playwright/test";

const e2eDb = process.env.E2E_DATABASE_URL;
if (!e2eDb) {
  throw new Error(
    "E2E_DATABASE_URL manquante. Les E2E écrivent en base : fournis une base dédiée (voir l'en-tête de playwright.config.ts). Ne JAMAIS pointer la base de dev.",
  );
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:3100",
  },
  globalSetup: "./e2e/global-setup.ts",
  webServer: {
    command: "npm run dev -- --port 3100",
    port: 3100,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: e2eDb,
      AUTH_SECRET: "e2e-secret-not-for-production",
      AUTH_TRUST_HOST: "true",
    },
  },
});
