// Page d'édition d'une soirée.

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { NightForm } from "@/components/night/night-form";
import { getDatePoll } from "@/server/date-poll";
import { getNightForOwner, nightToFormValues } from "@/server/nights";
import { makeUpdateNightAction } from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerNightTitle } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerNightTitle(id);
  return { title: pageTitle("Modifier la soirée", name) };
}

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditNightPage({ params }: Props) {
  const { id } = await params;
  const night = await getNightForOwner(id);
  if (!night) notFound();

  const session = await auth();
  if (night.ownerId !== session?.user?.id) notFound();

  const updateAction = await makeUpdateNightAction(id);
  const poll = await getDatePoll(id);
  const defaultValues = nightToFormValues(
    night,
    poll.map((option) => option.date),
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-4 lg:py-6">
      <Link
        href={`/nights/${id}`}
        className="inline-flex min-h-11 w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la soirée
      </Link>

      <div>
        <h1 className="text-title">
          Éditer la soirée
        </h1>
        <p className="mt-1 text-muted-foreground">
          Modifie le titre, les dates, le lieu ou la description.
        </p>
      </div>

      <NightForm
        defaultValues={defaultValues}
        action={updateAction}
        submitLabel="Enregistrer les modifications"
        successMessage="Soirée mise à jour"
      />
    </div>
  );
}
