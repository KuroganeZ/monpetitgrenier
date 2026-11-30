// Page de création d'une soirée.

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NightForm } from "@/components/night/night-form";
import { createNightAction } from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Nouvelle soirée") };

export default function NewNightPage() {
  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href="/nights"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour aux soirées
      </Link>

      <div>
        <h1 className="text-title">
          Nouvelle soirée
        </h1>
        <p className="mt-1 text-muted-foreground">
          Crée une soirée, puis tu pourras y proposer des jeux et inviter tes
          amis.
        </p>
      </div>

      <NightForm
        action={createNightAction}
        submitLabel="Créer la soirée"
        successMessage="Soirée créée"
      />
    </div>
  );
}
