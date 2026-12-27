import Link from "next/link";
import { BookOpen, ChevronDown } from "lucide-react";
import type { RulesGuide } from "@/lib/validation/rules-guide";

type SourceLine = { doc: string; section?: string; pages?: number[] };

/** Le repère reste lisible même replié. Aucun contenu ni référence n'est
 * déduit de l'édition : on affiche uniquement les sources du guide. */
export function GuideSourceNote({ guide, refs, base, article }: { guide: RulesGuide; refs: readonly SourceLine[]; base: string; article?: string }) {
  const lines = refs.map(ref => {
    const source = guide.sources.find(s => s.id === ref.doc);
    return {
      short: [source?.label ?? source?.titre ?? ref.doc, ref.section, ref.pages?.length ? `p. ${ref.pages.join(", ")}` : null].filter(Boolean).join(" · "),
      full: [source?.titre ?? ref.doc, source?.fichier, source?.note].filter(Boolean).join(" · "),
    };
  });
  if (!lines.length && !article) return null;
  return (
    <details className="group min-w-0 text-xs text-muted-foreground">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md py-2 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <BookOpen className="size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 wrap-anywhere">{article ? `§ ${article} · ` : ""}{lines.map(line => line.short).join(" ; ")}</span>
        <ChevronDown className="size-4 shrink-0 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="space-y-1 border-l pl-3">
        {guide.jeu.editionConnue ? <p>Édition : {guide.jeu.editionConnue}</p> : null}
        {guide.version ? <p>Guide v{guide.version}</p> : null}
        {lines.map((line, i) => <p key={i} className="wrap-anywhere">{line.full}</p>)}
        <Link href={`${base}/sources`} className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-2">Sources et périmètre</Link>
      </div>
    </details>
  );
}
