// Les livrets de règles d'un jeu : le téléphone les ouvre dans sa propre
// visionneuse, bien meilleure qu'un PDF intégré à une page.
//
// Deux tailles :
//   - normale : petits boutons, à côté d'autres contenus ;
//   - `prominent` : un gros bouton par livret, pleine largeur, pour l'onglet
//     « Règles » où le livret est l'une des premières choses qu'on cherche.
//     Sans livret, le propriétaire y voit un bouton « Ajouter un livret ».

import Link from "next/link";
import { BookMarked, ExternalLink, FileUp, Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  rulebooks: { id: string; title: string }[];
  /** Adresse d'un livret : elle diffère pour le propriétaire et les invités. */
  hrefFor: (id: string) => string;
  manageHref?: string;
  prominent?: boolean;
};

export function RulebookLinks({ rulebooks, hrefFor, manageHref, prominent = false }: Props) {
  if (prominent) {
    if (rulebooks.length === 0) {
      return manageHref ? (
        <Link
          href={manageHref}
          className="flex min-h-14 items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground"
        >
          <FileUp className="size-5 shrink-0" aria-hidden />
          Ajouter le livret de règles (PDF)
        </Link>
      ) : null;
    }
    return (
      <section aria-label="Livrets de règles" className="flex flex-col gap-2">
        {rulebooks.map((book) => (
          <a
            key={book.id}
            href={hrefFor(book.id)}
            target="_blank"
            rel="noreferrer"
            className="group flex min-h-16 items-center gap-4 rounded-xl border-2 border-ink/80 bg-card p-4 shadow-[0_3px_0_var(--paper-shadow)] transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_5px_0_var(--paper-shadow)] active:translate-y-[3px] active:shadow-none motion-reduce:transform-none"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <BookMarked className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{book.title}</span>
              <span className="block text-sm text-muted-foreground">Ouvrir le livret (PDF)</span>
            </span>
            <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </a>
        ))}
        {manageHref ? (
          <Link
            href={manageHref}
            className="inline-flex min-h-9 w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
          >
            <Pencil className="size-3.5" aria-hidden />
            Gérer les livrets
          </Link>
        ) : null}
      </section>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {rulebooks.map((book) => (
        <a
          key={book.id}
          href={hrefFor(book.id)}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <BookMarked />
          {book.title}
        </a>
      ))}
      {manageHref ? (
        <Link
          href={manageHref}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
        >
          <Pencil className="size-3.5" aria-hidden />
          Gérer
        </Link>
      ) : null}
    </div>
  );
}
