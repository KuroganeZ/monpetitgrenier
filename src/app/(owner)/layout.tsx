// Layout des pages propriétaires. Vérifie la session côté serveur et redirige
// vers /login si l'utilisateur n'est pas connecté.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Dices, History, LogOut, Settings } from "lucide-react";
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
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-semibold tracking-tight"
          >
            <Dices className="size-5 text-amber-600" />
            Mon Petit Grenier
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <Link
              href="/history"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Historique"
            >
              <History />
              <span className="hidden sm:inline">Historique</span>
            </Link>
            <Link
              href="/settings"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
              aria-label="Paramètres"
            >
              <Settings />
              <span className="hidden sm:inline">Paramètres</span>
            </Link>
            <span className="hidden text-muted-foreground sm:inline">
              {session.user.name}
            </span>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                aria-label="Se déconnecter"
              >
                <LogOut />
                <span className="hidden sm:inline">Se déconnecter</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
