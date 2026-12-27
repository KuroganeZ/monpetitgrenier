import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { CoverFlightTracker } from "@/components/game/cover-flight-tracker";
import { Toaster } from "@/components/ui/sonner";
import { IPHONE_SCREENS, PWA_COLORS, splashFile, type SplashTheme } from "@/lib/pwa-art";
import { getTheme } from "@/lib/theme-cookie";
import "./globals.css";
import { MotionProvider } from "@/components/motion/motion-provider";

// Polices hébergées dans le dépôt (src/app/fonts/, licence OFL jointe)
// plutôt que next/font/google : le build ne dépend plus de Google Fonts,
// qui faisait échouer la CI et le build Docker du NAS quand il ne
// répondait pas. Fichiers variables (axe de graisse seul), sous-ensemble
// latin : de quoi écrire le français, « » ’ € compris. Voir fonts/README.md.

// Figtree plutôt que Montserrat : plus étroite, elle tient un nom de jeu
// sur deux lignes dans la grille de trois jaquettes du téléphone, et
// reste lisible jusqu'à 12 px.
const figtree = localFont({
  src: "./fonts/figtree-latin-wght-normal.woff2",
  variable: "--font-sans",
  weight: "300 900",
});

// Archivo, en capitales étroites : tous les titres de l'app (« Ce soir,
// on sort quoi ? », le nom d'un jeu sur sa carte). Fichier à deux axes,
// graisse et largeur : c'est la largeur (font-stretch) qui donne le
// condensé, d'où la déclaration ci-dessous. Branchée sur --font-heading
// dans globals.css.
const archivo = localFont({
  src: "./fonts/archivo-latin-wdth-normal.woff2",
  variable: "--font-archivo",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
});

// Titre d'affiche Club 57 : la même police que le catalogue de recette,
// versionnée sous OFL. Archivo reste utilisé par les petits titres.
const barlow = localFont({
  src: "./fonts/barlow-condensed-latin-700-normal.woff",
  variable: "--font-barlow",
  weight: "700",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mon Petit Grenier",
  description:
    "Organise tes soirées jeux et gère ta ludothèque de jeux de société.",
  // Le manifeste est défini dans app/manifest.ts et servi sur /manifest.webmanifest.
  // Next attache automatiquement le <link rel="manifest"> ici.
  manifest: "/manifest.webmanifest",
  // Meta tags iOS pour que l'app s'installe correctement sur l'écran d'accueil :
  // mode standalone, titre dédié, statut bar transparente.
  appleWebApp: {
    capable: true,
    title: "Mon Petit Grenier",
    statusBarStyle: "default",
    // Écran de lancement de l'app installée : sans lui, iOS affiche un
    // écran blanc, même en sombre. Une image par modèle d'iPhone (iOS
    // exige la taille exacte), en clair et en sombre selon le réglage de
    // l'appareil. Images générées au build (app/pwa/[file]/route.tsx).
    startupImage: IPHONE_SCREENS.flatMap((screen) =>
      (["light", "dark"] as SplashTheme[]).map((theme) => ({
        url: `/pwa/${splashFile(screen, theme)}`,
        media:
          `(device-width: ${screen.width}px) and (device-height: ${screen.height}px)` +
          ` and (-webkit-device-pixel-ratio: ${screen.ratio})` +
          ` and (orientation: portrait) and (prefers-color-scheme: ${theme})`,
      })),
    ),
  },
};

export const viewport: Viewport = {
  // Sans viewport-fit=cover, iOS renvoie 0 pour env(safe-area-inset-*) :
  // la barre du bas réservait bien la place de l'indicateur d'accueil,
  // mais d'une valeur nulle. Installée sur l'écran d'accueil d'un iPhone
  // à encoche ou à Dynamic Island, l'app passait alors sous la zone de
  // l'indicateur, et les libellés de la barre étaient rognés.
  viewportFit: "cover",
  // Laisser le navigateur gérer le zoom (notamment le pincement iOS).
  // Ni maximumScale ni userScalable:false : le grossissement reste libre.
  themeColor: [
    // La barre d'adresse du navigateur prend cette couleur. Adaptative
    // light / dark selon la préférence système (la classe sur <html>
    // pilote le rendu interne mais ne change pas la color-scheme du browser).
    // = --background de la palette Club 57, en cohérence avec la PWA.
    { media: "(prefers-color-scheme: light)", color: PWA_COLORS.paper },
    { media: "(prefers-color-scheme: dark)", color: PWA_COLORS.ink },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Classe du thème sur <html> : « dark », « light » ou « system » (le
  // variant dark: de globals.css suit alors le réglage de l'appareil).
  const theme = await getTheme();
  return (
    <html
      lang="fr"
      // Le défilement doux (globals.css) est déclaré à Next : il le coupe
      // le temps d'un changement de page, pour arriver directement en haut.
      data-scroll-behavior="smooth"
      className={`${figtree.variable} ${archivo.variable} ${barlow.variable} h-full antialiased ${theme}`}
    >
      <body className="min-h-full flex flex-col">
        <MotionProvider>{children}</MotionProvider>
        <CoverFlightTracker />
        <Toaster richColors theme={theme} />
      </body>
    </html>
  );
}
