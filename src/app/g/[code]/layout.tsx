// Layout du lien invité d'un guide (/g/[code]) : l'enseigne seule, sans
// navigation ni compte. Même en-tête que la ludothèque partagée.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Mascot } from "@/components/shared/mascot";

export const metadata: Metadata = {
  // Un lien partagé entre amis : pas dans les moteurs de recherche.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function GuestGuideLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-ground">
      <header>
        <div className="mx-auto flex max-w-7xl items-center px-4 pt-3 pb-1 lg:px-8">
          <span className="inline-flex items-center gap-2 font-heading text-xl leading-none font-extrabold tracking-wide text-primary [font-stretch:62.5%]">
            <Mascot mood="joie" size={34} className="-my-2" />
            Mon Petit Grenier
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}
