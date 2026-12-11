// Lien invité d'un guide (/g/[code]) : les étapes que l'hôte a gardées
// (première partie du livret, ou chapitres du parcours de découverte). Sans compte, sans
// soirée : aucun prénom, aucun RSVP, aucune liste de jeux.

import type { Metadata } from "next";
import { GuestPremierePartie } from "@/components/rules-guide/guide-premiere-partie";
import { cheminKey, makeGuideLinks } from "@/components/rules-guide/guide-links";
import { premierePartieChapters } from "@/lib/rules-guide/premiere-partie";
import { loadGuestGuide } from "./regles/load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Première partie — Mon Petit Grenier" };

type Props = { params: Promise<{ code: string }> };

export default async function GuestGuideHomePage({ params }: Props) {
  const { code } = await params;
  const loaded = await loadGuestGuide(code);
  if ("fallback" in loaded) return loaded.fallback;
  const { frame, scope, etapes, home } = loaded;
  return (
    <GuestPremierePartie
      guide={frame.guide}
      gameName={frame.gameName}
      scope={scope}
      etapes={etapes}
      chapters={premierePartieChapters(frame.guide, etapes)}
      links={makeGuideLinks(frame.base, frame.guide)}
      home={home}
      storageKey={cheminKey(home)}
    />
  );
}
