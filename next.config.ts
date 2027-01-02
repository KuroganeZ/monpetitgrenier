import type { NextConfig } from "next";
import { resolveBuildVersion } from "./src/lib/build-version";

const buildVersion = resolveBuildVersion(
  process.env.MPG_BUILD_VERSION,
  process.env.MPG_BUILD_COMMIT,
);

const nextConfig: NextConfig = {
  // Génère .next/standalone/ avec un server.js minimal et uniquement les
  // dépendances tracées par @vercel/nft. L'image Docker finale passe de
  // ~1 Go à ~150 Mo. Doc : node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/output.md
  output: "standalone",
  // La recette OAuth dispose de sa propre sortie et ne bloque pas la preview Root.
  ...(process.env.MPG_MCP_OAUTH_PROVIDER_TEST === "1" ? { distDir: ".next-oauth-test" } : {}),

  // Numéro de build du mode hors ligne : la page enregistre
  // /sw.js?v=<ce numéro>. Chaque build donne donc un nouveau service
  // worker, qui purge les caches du précédent (cf. public/sw.js).
  env: {
    NEXT_PUBLIC_SW_VERSION: Date.now().toString(36),
    // Figées à la compilation, jamais relues dans l’environnement du NAS.
    MPG_APP_VERSION: buildVersion?.version ?? "",
    MPG_APP_COMMIT: buildVersion?.commit ?? "",
  },

  // Le service worker et ses règles : toujours revalidés, pour qu'un
  // déploiement soit vu dès la visite suivante.
  async headers() {
    return [
      ...["/sw.js", "/sw-rules.js"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "no-cache" }] })),
      { source: "/l/:path*", headers: [
        { key: "Cache-Control", value: "private, no-store, max-age=0" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
      ] },
    ];
  },

  // L'ancienne page d'édition de l'aide de jeu (retirée le 2026-12-06)
  // gérait aussi les livrets : les anciens liens et favoris y mènent.
  // Doc : node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/redirects.md
  async redirects() {
    return [
      {
        source: "/library/:id/aid/edit",
        destination: "/library/:id/livrets",
        permanent: false,
      },
      // Les souhaits (retirés le 2026-12-06) : une ancienne fiche mène à
      // la même fiche dans la ludothèque.
      { source: "/wishlist/:id", destination: "/library/:id", permanent: false },
      { source: "/wishlist", destination: "/", permanent: false },
    ];
  },

  // Polices des images next/og (carte souvenir, cartes de la rétro), lues sur
  // le disque à l'exécution : le traçage ne les voit pas tout seul.
  outputFileTracingIncludes: {
    "/n/[shareCode]/souvenir": ["src/app/fonts/archivo-souvenir-*.ttf"],
    "/retro/[annee]/carte/[carte]": ["src/app/fonts/archivo-souvenir-*.ttf"],
  },

  // Optimiseur d'images (cf. components/game/game-image.tsx) : seules les
  // boîtes servies par BGG sont redimensionnées par le serveur.
  // Doc : node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md
  images: {
    remotePatterns: [new URL("https://cf.geekdo-images.com/**")],
    localPatterns: [], // local mascot/avatar assets are unoptimized; no private route proxy
    // Obligatoire depuis Next 16 : la liste des qualités autorisées.
    qualities: [75],
    // Une image BGG ne change jamais à adresse égale : on garde la version
    // redimensionnée un mois au lieu de 4 heures.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },

  // Les guides des règles s'importent par Server Action (JSON entier dans
  // le corps de la requête). La limite par défaut, 1 Mo, est trop juste
  // pour un jeu à nombreuses factions (Root complet : plusieurs centaines
  // de Ko, sérialisation comprise).
  // Doc : node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/serverActions.md
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
