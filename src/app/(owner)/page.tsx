// Tableau de bord — page d'accueil du propriétaire (route /).
// La protection auth est gérée par le layout (owner) parent.

import Link from "next/link";
import { auth } from "@/auth";

export default async function DashboardPage() {
  // Le layout (owner) garantit qu'on a une session, mais TS l'ignore.
  const session = await auth();
  const name = session?.user?.name ?? "";

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">
          Bonjour {name} !
        </h1>
        <p className="mt-1 text-neutral-600">
          Que veux-tu faire aujourd&apos;hui ?
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Link
          href="/library"
          className="group flex min-h-[220px] flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-8 transition hover:border-neutral-900 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          <span className="inline-flex h-1.5 w-12 rounded-full bg-amber-400" />
          <div>
            <h2 className="text-xl font-medium">Ma bibliothèque</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Consulter et gérer mes jeux de société.
            </p>
          </div>
        </Link>

        <Link
          href="/nights"
          className="group flex min-h-[220px] flex-col justify-between rounded-2xl border border-neutral-200 bg-white p-8 transition hover:border-neutral-900 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
        >
          <span className="inline-flex h-1.5 w-12 rounded-full bg-emerald-500" />
          <div>
            <h2 className="text-xl font-medium">Mes soirées</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Organiser une soirée, inviter des amis, voter.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
