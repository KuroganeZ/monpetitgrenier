// Tableau de bord — page d'accueil du propriétaire (route /).
// La protection auth est gérée par le layout (owner) parent.

import Link from "next/link";
import { auth } from "@/auth";

export default async function DashboardPage() {
  // Le layout (owner) garantit qu'on a une session, mais TS l'ignore.
  const session = await auth();
  const name = session?.user?.name ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Bonjour {name} !</h1>
        <p className="text-neutral-600">Que veux-tu faire aujourd&apos;hui ?</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/library"
          className="rounded-lg border border-neutral-200 bg-white p-5 transition hover:border-neutral-400 hover:shadow-sm"
        >
          <h2 className="mb-1 font-medium">Ma bibliothèque</h2>
          <p className="text-sm text-neutral-600">
            Consulter et gérer mes jeux de société.
          </p>
        </Link>

        <Link
          href="/nights"
          className="rounded-lg border border-neutral-200 bg-white p-5 transition hover:border-neutral-400 hover:shadow-sm"
        >
          <h2 className="mb-1 font-medium">Mes soirées</h2>
          <p className="text-sm text-neutral-600">
            Organiser une soirée, inviter des amis, voter.
          </p>
        </Link>
      </div>
    </div>
  );
}
