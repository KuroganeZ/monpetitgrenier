// Lien invité d'un guide (propriétaire) : si le guide décrit une première
// partie officielle, Griotte en recommande toutes les étapes ; sinon l'hôte
// compose son périmètre à partir des chapitres du parcours de découverte.
// Il valide, puis partage le lien /g/[code]. Le lien ne dit rien des soirées.

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, BookOpenText } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Mascot } from "@/components/shared/mascot";
import { Button, buttonVariants } from "@/components/ui/button";
import { LibraryShareCard } from "@/components/settings/library-share-card";
import { GuideText } from "@/components/rules-guide/guide-content";
import { makeGuideLinks } from "@/components/rules-guide/guide-links";
import { etapeKind, PremierePartieRefs } from "@/components/rules-guide/guide-premiere-partie";
import { pageTitle } from "@/lib/page-title";
import { recommendedEtapes, shareScope } from "@/lib/rules-guide/premiere-partie";
import { getGameById } from "@/server/games";
import { getGuestGuideShare } from "@/server/guide-share";
import { ownerGameName } from "@/server/page-titles";
import { getRulesGuide } from "@/server/rules-guide";
import { disableGuestGuideAction, renewGuestGuideAction, saveGuestGuideAction } from "./actions";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerGameName(id);
  return { title: pageTitle("Lien invité", "Guide des règles", name) };
}

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const ERRORS: Record<string, string> = {
  vide: "Garde au moins une étape.",
  enregistrement: "Le parcours n'a pas pu être enregistré. Réessaie.",
};

export default async function GuestGuideSharePage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const game = await getGameById(id);
  if (!game) notFound();
  const [stored, share] = await Promise.all([getRulesGuide(id), getGuestGuideShare(id)]);
  const back = (
    <Link
      href={`/library/${id}/guide`}
      className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Retour au guide
    </Link>
  );

  const pp = stored ? shareScope(stored.guide) : null;
  if (!stored || !pp || !share) {
    return (
      <div className="flex flex-col gap-5 py-4 lg:py-6">
        {back}
        <EmptyState
          icon={BookOpenText}
          title="Rien à partager dans ce guide"
          description="Ce guide n'a ni première partie officielle (champ « premierePartie ») ni parcours de découverte (« parcoursDecouverte ») : il faut en ajouter un au fichier, puis le réimporter."
          action={
            <Link href={`/library/${id}/guide/importer`} className={buttonVariants({ variant: "outline" })}>
              Remplacer le guide
            </Link>
          }
        />
      </div>
    );
  }

  const links = makeGuideLinks(`/library/${id}/guide`, stored.guide);
  const known = new Set(pp.etapes.map((e) => e.id));
  const saved = share.etapes.filter((e) => known.has(e));
  // Rien de validé : la recommandation de Griotte est cochée d'office
  // (aucune sans première partie officielle : l'hôte compose).
  const checked = new Set(saved.length > 0 ? saved : recommendedEtapes(pp));
  const error = typeof sp.erreur === "string" ? ERRORS[sp.erreur] : undefined;

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      {back}

      <header className="flex items-start gap-3">
        <Mascot mood="reflexion" size={64} />
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Lien invité — {game.name}</h1>
          {pp.source === "livret" ? (
            <p className="text-sm text-muted-foreground">
              Je te recommande la première partie du livret : <strong>{pp.titre}</strong>.
              Décoche les étapes que tu préfères gérer toi-même, valide, puis envoie le lien.
              Ton invité l&apos;ouvre sans compte, et garde tout le guide pour la table.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ce guide ne décrit pas de première partie officielle : je ne recommande rien.
              Coche les chapitres du parcours de découverte à faire apprendre, valide, puis
              envoie le lien. Ton invité l&apos;ouvre sans compte, et garde tout le guide pour
              la table.
            </p>
          )}
        </div>
      </header>

      {pp.intro ? (
        <p className="text-sm">
          <GuideText text={pp.intro} links={links} />
        </p>
      ) : null}
      <PremierePartieRefs guide={stored.guide} refs={pp.refs} />

      <form action={saveGuestGuideAction.bind(null, id)} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">Les étapes à partager</legend>
          {pp.etapes.map((e, i) => {
            const { label, Icon } = etapeKind(e);
            return (
              <label
                key={e.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3 has-[:checked]:border-mustard-400"
              >
                <input
                  type="checkbox"
                  name="etape"
                  value={e.id}
                  defaultChecked={checked.has(e.id)}
                  className="mt-1 size-5 shrink-0 accent-primary"
                />
                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {i + 1}. <Icon className="size-3.5" aria-hidden /> {label}
                    {e.fiches.length ? ` · ${e.fiches.length} fiche${e.fiches.length > 1 ? "s" : ""}` : null}
                  </span>
                  <span className="block font-semibold">{e.titre}</span>
                  {e.consigne ? (
                    <span className="block text-sm text-muted-foreground">
                      <GuideText text={e.consigne} links={links} />
                    </span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </fieldset>

        {pp.horsPerimetre.length > 0 ? (
          <div className="rounded-xl bg-muted p-3 text-sm">
            <p className="font-semibold">Laissé de côté par le livret pour cette première partie</p>
            <ul className="list-disc pl-5">
              {pp.horsPerimetre.map((t, i) => (
                <li key={i}>
                  <GuideText text={t} links={links} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        {sp.ok === "1" ? (
          <p role="status" className="text-sm font-medium text-teal">
            Parcours validé. Le lien ci-dessous montre ces étapes.
          </p>
        ) : null}

        <Button type="submit" className="w-fit">
          {share.code ? "Mettre à jour le parcours" : "Valider et créer le lien"}
        </Button>
      </form>

      {share.code ? (
        <section aria-labelledby="lien" className="flex flex-col gap-2 border-t pt-5">
          <h2 id="lien" className="font-semibold">
            Le lien à envoyer
          </h2>
          <LibraryShareCard
            shareCode={share.code}
            renewAction={renewGuestGuideAction.bind(null, id)}
            disableAction={disableGuestGuideAction.bind(null, id)}
            path="/g"
            labels={{
              create: "Recréer le lien",
              disable: "Couper le lien",
              disableConfirm: "Couper le lien ? Il affichera « Ce guide n'est pas disponible ».",
              shareTitle: `Première partie de ${game.name}`,
            }}
            testId="guest-guide-url"
          />
        </section>
      ) : null}
    </div>
  );
}
