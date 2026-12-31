import Link from "next/link";
import { consultationOwnerAllowed } from "@/server/griotte-consultation";
import { arbiterEnabled } from "@/server/griotte-arbiter";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { Mascot } from "@/components/shared/mascot";
import { GuidePicker } from "@/components/nav/guide-picker";
import { pageTitle } from "@/lib/page-title";
import { listOwnerGuideCatalog } from "@/server/rules-guide";

export const metadata = { title: pageTitle("Griotte") };

export default async function GriottePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  return (
    <div className="space-y-6 py-4">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-title">Griotte</h1>
          <p className="mt-1 max-w-[70ch] text-muted-foreground">Apprendre un jeu ou trouver une règle à table.</p>
        </div>
        <Mascot state="chercher" size={64} />
      </header>
      {await consultationOwnerAllowed(session.user.id,"arcs") && <Link href="/griotte/consulter/arcs" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Arcs</Link>}
      {await consultationOwnerAllowed(session.user.id,"eternal") && <Link href="/griotte/consulter/eternal" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Eternal Decks</Link>}
      {await consultationOwnerAllowed(session.user.id,"eclipse") && <Link href="/griotte/consulter/eclipse" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Eclipse</Link>}
      {await consultationOwnerAllowed(session.user.id) && <Link href="/griotte/consulter" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Consulter les règles · pilote Root</Link>}
      {arbiterEnabled() && <Link href="/griotte/arbitrer" className="flex min-h-12 items-center rounded-xl border bg-card px-4 font-semibold text-primary">Arbitrer une situation · pilote Griotte</Link>}
      <GuidePicker guides={await listOwnerGuideCatalog()} />
    </div>
  );
}
