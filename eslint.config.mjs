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
  // légitime, comme pour le manifeste Node autonome transporté sur le NAS.
  {
    files: ["scripts/**/*.js", "scripts/griotte-h17-browser.cjs", "scripts/griotte-h17-normal-browser.cjs", "ops/backup-assets-manifest*.cjs"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
]);

export default eslintConfig;
