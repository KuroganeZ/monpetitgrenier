import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Génère .next/standalone/ avec un server.js minimal et uniquement les
  // dépendances tracées par @vercel/nft. L'image Docker finale passe de
  // ~1 Go à ~150 Mo. Doc : node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md
  output: "standalone",
};

export default nextConfig;
