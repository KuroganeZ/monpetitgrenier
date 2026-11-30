// Premier lancement : création du compte propriétaire via UI (alternative
// au script scripts/create-owner.js). Utilisable UNE fois : si un compte
// existe déjà, redirige vers /login (la Server Action refuse aussi côté
// serveur — défense en profondeur).

import { redirect } from "next/navigation";
import { hasOwner } from "@/server/owner";
import { SetupForm } from "./setup-form";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Création du compte") };

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (await hasOwner()) redirect("/login");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ground p-4">
      <SetupForm />
    </main>
  );
}
