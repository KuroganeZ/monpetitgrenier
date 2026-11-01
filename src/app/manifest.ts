// Manifeste PWA — déclare l'app comme installable.
// Next.js sert ce fichier sur /manifest.webmanifest automatiquement.

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mon Petit Grenier",
    short_name: "MPG",
    description:
      "Organise tes soirées jeux et gère ta bibliothèque de jeux de société.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3ebdb",
    theme_color: "#b8402f",
    lang: "fr",
    icons: [
      {
        // L'icône SVG (app/icon.svg) sert pour toutes les tailles : les
        // navigateurs modernes la scalent à la résolution demandée.
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        // Apple iOS prend l'icône 180×180 PNG depuis app/apple-icon.tsx.
        // Pour Chrome/Edge installable on l'expose aussi via manifest.
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
