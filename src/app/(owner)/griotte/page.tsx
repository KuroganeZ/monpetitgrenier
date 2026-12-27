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
      <GuidePicker guides={await listOwnerGuideCatalog()} />
    </div>
  );
}
