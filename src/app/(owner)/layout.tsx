// Layout des pages propriétaires. Vérifie la session côté serveur et redirige
// vers /login si l'utilisateur n'est pas connecté.
//
// Le header expose les sections principales (Bibliothèque / Wishlist /
// Soirées) en plus des outils (Historique / Paramètres / Déconnexion).
// Sur mobile, seules les icônes sont visibles pour économiser la place.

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
  Trophy,
} from "lucide-react";
import { auth, signOut } from "@/auth";
import { Button, buttonVariants } from "@/components/ui/button";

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
            <span className="hidden sm:inline">Mon Petit Grenier</span>
          </Link>

          {/* Nav principale (sections) */}
          <nav className="flex items-center gap-1 text-sm">
            <Link
              href="/library"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Bibliothèque"
            >
              <Library />
              <span className="hidden md:inline">Bibliothèque</span>
            </Link>
            <Link
              href="/wishlist"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Wishlist"
            >
              <Bookmark />
              <span className="hidden md:inline">Wishlist</span>
            </Link>
            <Link
              href="/nights"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Soirées"
            >
              <PartyPopper />
              <span className="hidden md:inline">Soirées</span>
            </Link>
            <Link
              href="/leaderboard"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Classements"
            >
              <Trophy />
              <span className="hidden md:inline">Classements</span>
            </Link>
          </nav>

          {/* Outils + compte */}
          <div className="flex items-center gap-1 text-sm">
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

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
