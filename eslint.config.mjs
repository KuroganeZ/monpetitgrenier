import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-oauth-test/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Worktrees git créés par Claude Code : des copies complètes du dépôt,
    // avec leurs propres .next et node_modules. Sans cette ligne, le lint
    // du dépôt principal les parcourt et remonte des dizaines de milliers
    // d'erreurs sur du code généré.
    ".claude/**",
    // Rapports Playwright (traces, captures).
    "playwright-report/**",
    "test-results/**",
  ]),
  // scripts/ contient des utilitaires Node autonomes en CommonJS (ex.
  // create-owner.js, lancé via `node scripts/...`). require() y est
  // légitime — on désactive la règle ESM uniquement pour ce dossier.
  {
    files: ["scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
]);

export default eslintConfig;
