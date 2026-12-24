// L'action principale du lien invité : commencer, ou reprendre au premier
// chapitre pas encore fini. La progression est lue dans le navigateur
// (chemin-progress) ; au rendu serveur, rien n'est commencé.

"use client";

import Link from "next/link";
import { ChevronRight, GraduationCap } from "lucide-react";
import { resumePoint } from "@/lib/rules-guide/premiere-partie";
import { useCheminProgress } from "./chemin-progress";

export type NextChapter = {
  id: string;
  /** Numéro de l'étape dans le parcours partagé. */
  number: number;
  titre: string;
  href: string;
  cards: number;
  minutes: number;
};

export function PremierePartieNext({
  storageKey,
  chapters,
  direct = false,
}: {
  storageKey: string;
  chapters: NextChapter[];
  direct?: boolean;
}) {
  const progress = useCheminProgress(storageKey);
  const point = resumePoint(
    chapters.map((c) => c.id),
    progress.chapters,
  );
  if (!point) return null;
  const { verb, done } = point;
  const target = chapters[point.index];
  if (direct) return (
    <Link href={target.href}>
      <GraduationCap aria-hidden />
      {done === 0 && verb === "Commencer" ? "Apprendre" : verb} avec Griotte
      <span className="sr-only"> · étape {target.number} sur {chapters.length}</span>
    </Link>
  );

  return (
    <div className="flex flex-col gap-2">
      <Link
        href={target.href}
        className="flex items-center gap-3 rounded-2xl bg-ink p-4 text-ink-foreground shadow-paper transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <GraduationCap className="size-6 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm opacity-80">
            {verb} avec Griotte · étape {target.number}
          </span>
          <span className="block font-heading text-lg font-semibold leading-snug">{target.titre}</span>
          <span className="block text-xs opacity-80">
            {target.cards} carte{target.cards > 1 ? "s" : ""} · environ {target.minutes} min
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 opacity-70" aria-hidden />
      </Link>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {done === 0
          ? `${chapters.length} chapitre${chapters.length > 1 ? "s" : ""} à apprendre, à ton rythme. Ta progression reste sur cet appareil.`
          : `${done} chapitre${done > 1 ? "s" : ""} sur ${chapters.length} appris. Ta progression reste sur cet appareil.`}
      </p>
    </div>
  );
}
