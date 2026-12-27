// Layout du lien invité d'un guide (/g/[code]) : l'enseigne seule, sans
// navigation ni compte. Même en-tête que la ludothèque partagée.
//
// Téléphone en paysage : les marges latérales évitent l'encoche (zones
// sûres, viewport-fit=cover dans app/layout.tsx) ; écran bas (≤ 30rem),
// en-tête et marges resserrés pour garder l'action dans le premier écran.
// data-guest-guide : au doigt, les commandes du guide partagé passent à
// 44 px (variant guest-touch, app/globals.css).

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Mascot } from "@/components/shared/mascot";

export const metadata: Metadata = {
  // Un lien partagé entre amis : pas dans les moteurs de recherche.
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

const SAFE_X =
  "pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]";

export default function GuestGuideLayout({ children }: { children: ReactNode }) {
  return (
    <div data-guest-guide className="min-h-screen bg-ground">
      <header>
        <div
          className={`mx-auto flex max-w-7xl items-center pt-[max(0.75rem,env(safe-area-inset-top))] pb-1 ${SAFE_X}`}
        >
          <span className="inline-flex items-center gap-2 font-heading text-xl leading-none font-extrabold tracking-wide text-primary [font-stretch:62.5%]">
            <Mascot state="accueillir" size={34} className="-my-2" />
            Mon Petit Grenier
          </span>
        </div>
      </header>
      <main
        className={`mx-auto max-w-7xl pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(max-height:30rem)]:pt-3 ${SAFE_X}`}
      >
        {children}
      </main>
    </div>
  );
}
