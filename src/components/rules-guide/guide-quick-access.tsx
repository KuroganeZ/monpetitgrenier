import Link from "next/link";
import { ArrowLeftRight, BookOpen, ChevronRight, Clock, ListChecks, BookMarked } from "lucide-react";
import { Mascot } from "@/components/shared/mascot";
import { compareGroups } from "@/lib/rules-guide/compare";
import type { RulesGuide } from "@/lib/validation/rules-guide";

export function GuideQuickAccess({ guide, base, inPlay = false, botHref }: { guide: RulesGuide; base: string; inPlay?: boolean; botHref?: string }) {
  const compareGroup = compareGroups(guide)[0];
  const material = (guide as { apprentissageV1?: { configurations: unknown[] } }).apprentissageV1?.configurations.length;
  const access = [
    ...(guide.boucle.length ? [{ label: "Mon tour", href: inPlay ? "#h-tour" : `${base}/partie#h-tour`, icon: Clock }] : []),
    ...(guide.lexique.length ? [{ label: "Lexique", href: `${base}/lexique${inPlay ? "?depuis=partie" : ""}`, icon: BookOpen }] : []),
    ...(compareGroup ? [{ label: "Comparer", href: `${base}/comparer?groupe=${encodeURIComponent(compareGroup.id)}`, icon: ArrowLeftRight }] : []),
    { label: "Sources", href: `${base}/sources`, icon: BookMarked },
    ...(material ? [{ label: "Matériel", href: `${base}/decouvrir#materiel`, icon: ListChecks }] : []),
    { label: "Apprendre", href: `${base}/decouvrir`, icon: ListChecks },
  ];
  return <section aria-labelledby="guide-quick-access" className="min-w-0 rounded-lg border bg-card p-3">
    <h2 id="guide-quick-access" className="mb-1 font-heading text-lg font-bold">Accès rapides</h2>
    <nav aria-label="Accès rapides du guide" className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-2">
      {access.map(({label, href, icon: Icon}) => <Link key={label} href={href} className="flex min-h-11 min-w-0 items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><Icon className="size-4 shrink-0 text-primary" aria-hidden /><span className="min-w-0 flex-1 wrap-anywhere">{label}</span><ChevronRight className="size-3 shrink-0 text-muted-foreground" aria-hidden /></Link>)}
    </nav>
    {botHref ? <Link href={botHref} className="mt-1 flex min-h-11 items-center gap-2 rounded-md border-t py-2 text-sm font-semibold text-primary hover:underline"><Mascot state="verifier" size={32} />Demander à Griotte</Link> : null}
  </section>;
}
