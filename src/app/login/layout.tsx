// Titre de l'onglet de la connexion : la page est un composant client,
// qui ne peut pas exporter de métadonnées.

import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Connexion") };

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
