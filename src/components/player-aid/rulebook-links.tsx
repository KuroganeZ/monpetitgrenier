// Les livrets de règles d'un jeu : le téléphone les ouvre dans sa propre
// visionneuse, bien meilleure qu'un PDF intégré à une page.

import Link from "next/link";
import { BookMarked, Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

type Props = {
  rulebooks: { id: string; title: string }[];
  /** Adresse d'un livret : elle diffère pour le propriétaire et les invités. */
  hrefFor: (id: string) => string;
  manageHref?: string;
};

export function RulebookLinks({ rulebooks, hrefFor, manageHref }: Props) {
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
