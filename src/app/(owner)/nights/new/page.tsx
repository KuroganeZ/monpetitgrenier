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
    <div className="mx-auto flex max-w-3xl flex-col gap-6 py-4 lg:py-6">
      <Link
        href="/nights"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour aux soirées
      </Link>

      <div>
        <h1 className="font-serif text-4xl font-bold tracking-tight">
          Nouvelle soirée
        </h1>
        <p className="mt-1 text-muted-foreground">
          Fixe une date ou lance un sondage. Tu pourras ensuite partager le lien et proposer des jeux.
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
