// /retro : la rétrospective de l'année qu'on raconte par défaut (l'année
// en cours, ou celle qui vient de finir en janvier, cf. lib/retro.ts).
//
// La session se vérifie ici aussi : elle rend la page dynamique, sans
// quoi la redirection serait figée à l'année du build.

import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { defaultRetroYear } from "@/lib/retro";

export default async function RetroIndexPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  // Server Component : rendu par requête, lire l'heure ici est correct.
  redirect(`/retro/${defaultRetroYear(new Date())}`);
}
