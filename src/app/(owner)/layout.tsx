// Layout des pages protégées. Vérifie la session côté serveur et redirige
// vers /login si l'utilisateur n'est pas connecté.
//
// Toutes les pages dans le groupe (owner)/ héritent de ce layout.

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";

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
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="font-semibold">
            Mon Petit Grenier
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-neutral-600">{session.user.name}</span>
            <form action={logoutAction}>
              <button
                type="submit"
                className="rounded-md border border-neutral-300 bg-white px-3 py-1 text-neutral-700 hover:bg-neutral-100"
              >
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  );
}
