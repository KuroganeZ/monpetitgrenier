// Layout des pages propriétaires. Vérifie la session côté serveur et redirige
// vers /login si l'utilisateur n'est pas connecté.
//
// Navigation :
//   - Mobile (< md) : header réduit au logo, navigation par la BottomNav
//     pouce-first (Accueil / Jeux / Ce soir ? / Soirées / Plus).
//   - Desktop (md+) : header complet (sections + outils + déconnexion).

import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bookmark,
  Dices,
  History,
  Library,
  LogOut,
  PartyPopper,
  Settings,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { auth, signOut } from "@/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { BottomNav } from "@/components/nav/bottom-nav";

export default async function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  async function logoutAction() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 font-semibold tracking-tight"
          >
            <Dices className="size-5 text-amber-600" />
            Mon Petit Grenier
          </Link>

          {/* Nav principale (sections) — desktop uniquement, la BottomNav
              prend le relais sur mobile. */}
          <nav className="hidden items-center gap-1 text-sm md:flex">
            <Link
              href="/tonight"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Sparkles className="text-amber-600" />
              Ce soir ?
            </Link>
            <Link
              href="/library"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Library />
              Bibliothèque
            </Link>
            <Link
              href="/library?status=wishlist"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Bookmark />
              Wishlist
            </Link>
            <Link
              href="/nights"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <PartyPopper />
              Soirées
            </Link>
            <Link
              href="/leaderboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              <Trophy />
              Classements
            </Link>
          </nav>

          {/* Outils + compte — desktop uniquement (mobile : page /more). */}
          <div className="hidden items-center gap-1 text-sm md:flex">
            <Link
              href="/amis"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Mes amis"
            >
              <Users />
              <span className="hidden lg:inline">Amis</span>
            </Link>
            <Link
              href="/history"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Historique"
            >
              <History />
              <span className="hidden lg:inline">Historique</span>
            </Link>
            <Link
              href="/settings"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Paramètres"
            >
              <Settings />
              <span className="hidden lg:inline">Paramètres</span>
            </Link>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                aria-label="Se déconnecter"
              >
                <LogOut />
                <span className="hidden lg:inline">Se déconnecter</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* pb-24 : réserve la place de la BottomNav fixe sur mobile. */}
      <main className="mx-auto max-w-5xl px-4 py-6 pb-24 md:pb-6">
        {children}
      </main>

      <BottomNav />
    </div>
  );
}
