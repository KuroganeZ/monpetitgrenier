import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Le titre identifie la destination, pas l'état des résultats. Le même
 * en-tête est rendu dans le skeleton et dans la page, quel que soit q. */
export function LibraryHeading() {
  return (
    <div data-library-heading className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="mb-1 text-xs font-bold tracking-widest text-muted-foreground uppercase">
          Mon Petit Grenier
        </p>
        <h1 className="font-serif text-3xl leading-tight font-bold tracking-tight sm:text-5xl">
          Ma ludothèque
        </h1>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/library/new"
          aria-label="Ajouter un jeu"
          className={cn(buttonVariants({ size: "icon" }), "md:hidden")}
        >
          <PackagePlus aria-hidden />
        </Link>
        <Link
          href="/library/new"
          className={cn(buttonVariants(), "hidden md:inline-flex")}
        >
          <PackagePlus aria-hidden />
          Ajouter un jeu
        </Link>
      </div>
    </div>
  );
}
