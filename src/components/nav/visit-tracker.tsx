// Compte chaque page ouverte par le propriétaire, pour Paramètres →
// Fréquentation. Envoie l'adresse et l'onglet à /api/visite, qui en
// déduit la section. Ni cookie, ni service tiers.
//
// Posé dans les layouts du propriétaire (pages normales et plein écran).
// Seulement en production : en dev, chaque rechargement à chaud
// compterait une visite.

"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { libraryUsageOf } from "@/lib/library-usage";

const ENABLED = process.env.NODE_ENV === "production";

export function VisitTracker() {
  const pathname = usePathname();
  const search = useSearchParams();
  const onglet = search.get("onglet");
  const libraryUsage = libraryUsageOf(pathname, search);

  useEffect(() => {
    if (!ENABLED) return;
    // keepalive : le comptage part même si on quitte la page aussitôt.
    fetch("/api/visite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pathname, onglet, libraryUsage }),
      keepalive: true,
    }).catch(() => {
      // Hors ligne ou serveur absent : une visite de moins, sans gravité.
    });
  }, [pathname, onglet, libraryUsage]);

  return null;
}
