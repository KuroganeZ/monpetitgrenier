import type { Metadata, Viewport } from "next";
import { Fraunces, Montserrat, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { getTheme } from "@/lib/theme-cookie";
import "./globals.css";

const montserrat = Montserrat({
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
    "Organise tes soirées jeux et gère ta bibliothèque de jeux de société.",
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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    // #0a0a0a = --background sombre (oklch 0.145). L'ancien #0f172a
    // (slate-900, bleuté) tranchait avec le header noir neutre de l'app.
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const theme = await getTheme();
  return (
    <html
      lang="fr"
      className={`${montserrat.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased ${
        theme === "dark" ? "dark" : ""
      }`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster richColors theme={theme} />
      </body>
    </html>
  );
}
