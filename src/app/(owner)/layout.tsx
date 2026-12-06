// Layout des pages propriétaires. Vérifie la session côté serveur et redirige
// vers /login si l'utilisateur n'est pas connecté.
//
// Navigation :
//   - Mobile (< md) : header réduit au logo, navigation par la BottomNav
//     pouce-first (Accueil / Jeux / Une partie / Soirées / Plus).
//   - Desktop (md+) : header complet (sections + outils + déconnexion).
//
// Le header débordait de 768 à 1439 px : logo (167) + sections (546) +
// outils avec libellés (455) = 1 209 px dans un conteneur de 1 024, d'où
// une barre de défilement horizontale sur toute la page et « Se
// déconnecter » coupé à 1280. Deux replis le font tenir :
//   - les outils restent en icônes à toutes les tailles (leur libellé
//     passe en `title`, visible au survol, et reste l'aria-label) ;
//   - entre md et lg, le logo perd son texte.

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  History,
  ListChecks,
  Library,
  LogOut,
  PartyPopper,
  Settings,
  Trophy,
  Users,
} from "lucide-react";
import { auth, signOut } from "@/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { BottomNav } from "@/components/nav/bottom-nav";
import { OfflineSupport } from "@/components/offline/offline-support";
import { VisitTracker } from "@/components/nav/visit-tracker";
import { cn } from "@/lib/utils";
import { Mascot } from "@/components/shared/mascot";
import { PlayerLooksProvider } from "@/components/player/player-looks";
import { getPlayerLooks } from "@/server/players";

/** Liens de la navigation de l'ordinateur : capitales étroites, comme
    les titres et la barre du téléphone. */
const NAV_LINK = "font-heading text-[15px] font-bold tracking-wide";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  // Server Component : rendu par requête, lire l'heure ici est correct.
  const looks = await getPlayerLooks(new Date());

  async function logoutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="min-h-dvh bg-ground">
      {/* Lien d'évitement : premier arrêt de la touche Tab, invisible tant
          qu'il n'a pas le focus. Il saute l'en-tête et ses liens. */}
      <a
        href="#contenu"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-3 focus-visible:top-[calc(0.75rem+env(safe-area-inset-top))] focus-visible:z-50 focus-visible:rounded-lg focus-visible:bg-primary focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-primary-foreground focus-visible:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Aller au contenu
      </a>
      {/* Au téléphone, l'en-tête se fond dans la page : juste l'enseigne,
          en capitales étroites à la couleur d'action, sans bandeau ni
          trait. À l'ordinateur, il porte la navigation et garde son
          bandeau. */}
      <header className="md:border-b md:bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-3 md:py-3 lg:px-8">
          <Link
            href="/"
            aria-label="Mon Petit Grenier — accueil"
            className="inline-flex shrink-0 items-center gap-2 font-heading text-xl leading-none font-extrabold tracking-wide text-primary [font-stretch:62.5%]"
          >
            {/* Griotte tient l'enseigne. */}
            <Mascot mood="joie" size={34} className="-my-2" />
            {/* Texte masqué seulement entre md et lg (voir en-tête). */}
            <span className="md:max-lg:sr-only">Mon Petit Grenier</span>
          </Link>

          {/* Nav principale (sections) — desktop uniquement, la BottomNav
              prend le relais sur mobile. */}
          <nav className="hidden items-center gap-1 text-sm md:flex">
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), NAV_LINK)}
            >
              <Library />
              Ludothèque
            </Link>
            <Link
              href="/nights"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), NAV_LINK)}
            >
              <PartyPopper />
              Soirées
            </Link>
            <Link
              href="/amis"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), NAV_LINK)}
            >
              <Users />
              Amis
            </Link>
            <Link
              href="/leaderboard"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                NAV_LINK,
                "md:max-lg:hidden",
              )}
            >
              <Trophy />
              Classements
            </Link>
          </nav>

          {/* Outils + compte — desktop uniquement (mobile : page /more).
              Icônes seules : `title` donne le libellé au survol. */}
          <div className="hidden items-center gap-1 text-sm md:flex">
            <Link
              href="/leaderboard"
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon-sm" }),
                "lg:hidden",
              )}
              aria-label="Classements"
              title="Classements"
            >
              <Trophy />
            </Link>
            <Link
              href="/listes"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              aria-label="Mes listes"
              title="Mes listes"
            >
              <ListChecks />
            </Link>
            <Link
              href="/history"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              aria-label="Historique"
              title="Historique"
            >
              <History />
            </Link>
            <Link
              href="/settings"
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              aria-label="Paramètres"
              title="Paramètres"
            >
              <Settings />
            </Link>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                size="icon-sm"
                aria-label="Se déconnecter"
                title="Se déconnecter"
              >
                <LogOut />
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Réserve la place de la BottomNav fixe sur mobile, zone de
          l'indicateur d'accueil de l'iPhone comprise : la barre grandit
          d'autant, le dernier élément de la page ne doit pas passer
          dessous. tabIndex -1 : le lien d'évitement y pose vraiment le
          focus, le Tab suivant part donc du contenu. */}
      <main
        id="contenu"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 pt-1 pb-[calc(6rem+env(safe-area-inset-bottom))] outline-none md:py-6 lg:px-8"
      >
        {/* Les jetons des amis, pour tous les avatars de l'app. */}
        <PlayerLooksProvider looks={looks}>{children}</PlayerLooksProvider>
      </main>

      <BottomNav />
      {/* Mode hors ligne : service worker et bandeau (voir public/sw.js). */}
      <OfflineSupport />
      {/* Paramètres → Fréquentation. Suspense : il lit ?onglet=. */}
      <Suspense fallback={null}>
        <VisitTracker />
      </Suspense>
    </div>
  );
}
