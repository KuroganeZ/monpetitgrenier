// Layout des pages propriétaires. Vérifie la session côté serveur et redirige
// vers /login si l'utilisateur n'est pas connecté.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Dices, LogOut } from "lucide-react";
import { auth, signOut } from "@/auth";
import { Button } from "@/components/ui/button";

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
          <div className="flex items-center gap-3 text-sm">
            <span className="text-muted-foreground">{session.user.name}</span>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut />
                Se déconnecter
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
