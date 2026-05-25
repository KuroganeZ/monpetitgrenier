// Config Vitest pour les tests unitaires.
//
// Environment node (pas de DOM nécessaire pour la logique pure type
// recommendation.ts ou format-game.ts). On configurera jsdom au cas par
// cas plus tard si on teste des composants React.
//
// Alias @/ identique à tsconfig pour pouvoir importer avec la même
// convention que le code de prod.

import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    // Convention : *.test.ts à côté du fichier testé, dans src/.
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
