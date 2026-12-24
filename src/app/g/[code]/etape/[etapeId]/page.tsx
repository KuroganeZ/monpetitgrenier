// Lien invité d'un guide : une étape « apprendre » de la première partie,
// en chapitre de Griotte (cartes, puis questions « Ai-je compris ? »). La
// progression reste dans le navigateur.

import type { Metadata } from "next";
import { isRoot } from "@/lib/rules-guide/root";
import "@/components/rules-guide/forest.css";
import { GuideChapter } from "@/components/rules-guide/guide-chapter";
import { cheminKey, makeGuideLinks } from "@/components/rules-guide/guide-links";
import { GuestGuideUnavailable } from "@/components/rules-guide/guest-guide-unavailable";
import { premierePartieChapters } from "@/lib/rules-guide/premiere-partie";
import { loadGuestGuide } from "../../regles/load-guide";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Première partie — Mon Petit Grenier" };

type Props = { params: Promise<{ code: string; etapeId: string }> };

export default async function GuestGuideEtapePage({ params }: Props) {
  const { code, etapeId } = await params;
  const loaded = await loadGuestGuide(code);
  if ("fallback" in loaded) return loaded.fallback;
  const { frame, etapes, home } = loaded;

  const chapters = premierePartieChapters(frame.guide, etapes);
  const i = chapters.findIndex((c) => c.id === etapeId);
  if (i < 0) return <GuestGuideUnavailable />;
  const chapter = chapters[i];
  const following = chapters[i + 1] ?? null;

  return (
    <div data-forest={isRoot(frame.guide.jeu) ? "chapter" : undefined}>
    <GuideChapter notebook={isRoot(frame.guide.jeu)}
      chapter={chapter}
      mainCount={chapters.length}
      next={
        following
          ? {
              titre: following.titre,
              href: `${home}/etape/${following.id}`,
              fiches: following.fiches.length,
              questions: following.questions.length,
            }
          : null
      }
      links={makeGuideLinks(frame.base, frame.guide)}
      cheminHref={home}
      storageKey={cheminKey(home)}
    />
    </div>
  );
}
