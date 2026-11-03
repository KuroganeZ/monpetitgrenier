// Manifeste PWA — déclare l'app comme installable.
// Next.js sert ce fichier sur /manifest.webmanifest automatiquement.

import type { MetadataRoute } from "next";
import { PWA_COLORS } from "@/lib/pwa-art";

export default function manifest(): MetadataRoute.Manifest {
  return {
    // Identité stable de l'app installée, même si start_url change un jour.
    id: "/",
    name: "Mon Petit Grenier",
    short_name: "MPG",
    description:
      "Organise tes soirées jeux et gère ta bibliothèque de jeux de société.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Pas d'orientation imposée : la tablette et le mode table doivent
    // pouvoir passer en paysage.
    //
    // Le papier de la palette (--background clair), comme le themeColor
    // du layout : l'écran de lancement d'Android et la barre de titre
    // enchaînent sans changer de couleur. Le manifeste n'a pas de
    // variante sombre.
    background_color: PWA_COLORS.paper,
    theme_color: PWA_COLORS.paper,
    lang: "fr",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      // PNG pour les navigateurs qui ne prennent pas le SVG (et l'audit
      // d'installabilité) ; générés au build par app/pwa/[file]/route.tsx.
      {
        src: "/pwa/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      // Android découpe cette version (cercle, goutte…) : fond plein et
      // dé dans la zone sûre.
      {
        src: "/pwa/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
