// Layout de la ludothèque partagée (/l/[code]) : l'enseigne seule, sans
// navigation ni compte. Même en-tête que les pages invité d'une soirée.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Mascot } from "@/components/shared/mascot";
import { resolveLibraryAccess } from "@/server/library-share";
import { OwnerShell } from "@/components/nav/owner-shell";

export const metadata: Metadata = {
  // Un lien partagé entre amis : pas dans les moteurs de recherche.
  robots: { index: false, follow: false },
};

export default async function SharedLibraryLayout({ children, params }: { children: ReactNode; params: Promise<{ shareCode: string }> }) {
  const { shareCode } = await params;
  const access = await resolveLibraryAccess(shareCode);
  if (access?.workspace) {
    const base = `/l/${shareCode}`;
    return <OwnerShell guestBase={base} brand={
      <a href={base} aria-label="Mon Petit Grenier — accueil" className="inline-flex min-h-11 min-w-11 items-center gap-2 font-serif text-base min-[375px]:text-lg sm:text-xl leading-none font-bold tracking-tight text-primary">
        <Mascot state="accueillir" size={34} className="-my-2" /><span className="whitespace-nowrap max-[350px]:sr-only">Mon Petit Grenier</span>
      </a>
    }>{children}</OwnerShell>;
  }
  return (
    <div data-guide-host className="min-h-screen bg-ground">
      <header>
        <div className="mx-auto flex max-w-7xl items-center px-4 pt-3 pb-1 lg:px-8">
          <span className="inline-flex items-center gap-2 font-heading text-xl leading-none font-extrabold tracking-wide text-primary [font-stretch:62.5%]">
            <Mascot state="accueillir" size={34} className="-my-2" />
            Mon Petit Grenier
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}
