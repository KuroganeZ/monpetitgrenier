import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { OwnerShell } from "@/components/nav/owner-shell";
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

  return (
    <OwnerShell brand={
      <Link href="/" aria-label="Mon Petit Grenier — accueil"
        className="inline-flex min-h-11 min-w-11 items-center gap-2 font-serif text-base min-[375px]:text-lg sm:text-xl leading-none font-bold tracking-tight text-primary">
        <Mascot state="accueillir" size={34} className="-my-2" />
        <span className="whitespace-nowrap max-[350px]:sr-only">Mon Petit Grenier</span>
      </Link>
    }>
      <PlayerLooksProvider looks={looks}>{children}</PlayerLooksProvider>
      <OfflineSupport />
      <Suspense fallback={null}><VisitTracker /></Suspense>
    </OwnerShell>
  );
}
