import Link from "next/link";
import { BookOpen, Compass } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hasMaterial, type RulesMaterial } from "@/lib/night-prep";

/** Tous les liens restent dans le périmètre de la soirée. La page cible
 * vérifie serveur le couple shareCode/jeu ; aucune autorisation n'est
 * décidée par ce composant. */
export function guestGameHrefs(shareCode: string, gameId: string, material: RulesMaterial) {
  const detail = `/n/${shareCode}/jeux/${gameId}`;
  return {
    detail,
    rules: material.hasGuide ? `${detail}/guide` : hasMaterial(material) ? `${detail}?onglet=regles` : null,
    learn: material.hasGuide ? `${detail}/guide/decouvrir` : null,
  };
}

export function GuestGameLinks({ detailHref, rulesHref, gameName }: {
  detailHref: string; rulesHref: string | null; gameName: string;
}) {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2">
      <Link href={detailHref} aria-label={`Voir la fiche de ${gameName}`}
        className={cn(buttonVariants({ variant: "outline" }), !rulesHref && "col-span-2")}>
        Voir la fiche
      </Link>
      {rulesHref ? (
        <Link href={rulesHref} aria-label={`Consulter les règles de ${gameName}`}
          className={buttonVariants({ variant: "outline" })}>
          <BookOpen aria-hidden /> Règles
        </Link>
      ) : <p className="col-span-2 text-xs text-muted-foreground">Pas encore d’aide de jeu disponible.</p>}
    </div>
  );
}

export function GuestLearnLink({ href }: { href: string }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline underline-offset-4">
    <Compass className="size-4 shrink-0" aria-hidden />Apprendre le jeu
  </Link>;
}
