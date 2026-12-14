import { MobileActions } from "@/components/nav/mobile-actions";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { History, LogOut } from "lucide-react";
import { auth, signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { BottomNav, DesktopNav } from "@/components/nav/bottom-nav";
import { OfflineSupport } from "@/components/offline/offline-support";
import { VisitTracker } from "@/components/nav/visit-tracker";
import { Mascot } from "@/components/shared/mascot";
import { PlayerLooksProvider } from "@/components/player/player-looks";
import { getPlayerLooks } from "@/server/players";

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
    <div className="mpg-owner min-h-dvh bg-ground text-foreground">
      {/* Lien d'évitement : premier arrêt de la touche Tab, invisible tant
          qu'il n'a pas le focus. Il saute l'en-tête et ses liens. */}
      <a
        href="#contenu"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:left-3 focus-visible:top-[calc(0.75rem+env(safe-area-inset-top))] focus-visible:z-50 focus-visible:rounded-lg focus-visible:bg-primary focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-semibold focus-visible:text-primary-foreground focus-visible:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Aller au contenu
      </a>
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 md:py-3 lg:px-8">
          <Link
            href="/"
            aria-label="Mon Petit Grenier — accueil"
            className="inline-flex min-w-0 items-center gap-2 font-serif text-lg min-[390px]:text-xl leading-none font-bold tracking-tight text-primary"
          >
            {/* Griotte tient l'enseigne. */}
            <Mascot mood="joie" size={34} className="-my-2" />
            {/* Texte masqué seulement entre md et lg (voir en-tête). */}
            <span className="max-[350px]:sr-only md:max-lg:sr-only">Mon Petit Grenier</span>
          </Link>

          <DesktopNav />
          <div className="flex shrink-0 items-center gap-1 md:hidden">
            <Link href="/history" aria-label="Journal · Historique" className="inline-flex size-11 items-center justify-center gap-1 rounded-xl text-sm font-semibold hover:bg-muted min-[410px]:w-auto min-[410px]:px-2">
              <History className="size-5" aria-hidden /><span className="max-[410px]:sr-only">Journal</span>
            </Link>
            <MobileActions />
          </div>
          <div className="hidden md:block">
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
