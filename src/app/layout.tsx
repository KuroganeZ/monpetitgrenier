import type { Metadata, Viewport } from "next";
import { Fraunces, Figtree, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { getTheme } from "@/lib/theme-cookie";
import "./globals.css";

// Figtree plutôt que Montserrat : plus étroite, elle tient un nom de jeu
// sur deux lignes dans la grille de trois jaquettes du téléphone, et
// reste lisible jusqu'à 12 px.
const figtree = Figtree({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Display serif chaleureuse pour les titres (branchée sur --font-heading
// dans globals.css) — le geste typographique qui sort du look template.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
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
  },
};

export const viewport: Viewport = {
  // Sans viewport-fit=cover, iOS renvoie 0 pour env(safe-area-inset-*) :
  // la barre du bas réservait bien la place de l'indicateur d'accueil,
  // mais d'une valeur nulle. Installée sur l'écran d'accueil d'un iPhone
  // à encoche ou à Dynamic Island, l'app passait alors sous la zone de
  // l'indicateur, et les libellés de la barre étaient rognés.
  viewportFit: "cover",
  themeColor: [
    // La barre d'adresse du navigateur prend cette couleur. Adaptative
    // light / dark selon la préférence système (la classe sur <html>
    // pilote le rendu interne mais ne change pas la color-scheme du browser).
    // = --background de la palette « Grenier éclairé » (papier / brun d'encre).
    { media: "(prefers-color-scheme: light)", color: "#fbf6ec" },
    { media: "(prefers-color-scheme: dark)", color: "#17120f" },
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
      className={`${figtree.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased ${theme}`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster richColors theme={theme} />
      </body>
    </html>
  );
}
