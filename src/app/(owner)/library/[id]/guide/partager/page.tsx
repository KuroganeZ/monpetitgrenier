// Lien invité d'un guide (propriétaire) : si le guide décrit une première
// partie officielle, Griotte en recommande toutes les étapes ; sinon l'hôte
// compose son périmètre à partir des chapitres du parcours de découverte.
// Il valide, puis partage le lien /g/[code]. Le lien ne dit rien des soirées.

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, BookOpenText, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Mascot } from "@/components/shared/mascot";
import { Button, buttonVariants } from "@/components/ui/button";
import { LibraryShareCard } from "@/components/settings/library-share-card";
import { GuideText } from "@/components/rules-guide/guide-content";
import { makeGuideLinks } from "@/components/rules-guide/guide-links";
import {
  etapeKind,
  OUT_OF_SCOPE_LIST,
  PremierePartieRefs,
} from "@/components/rules-guide/guide-premiere-partie";
import { pageTitle } from "@/lib/page-title";
import { recommendedEtapes, shareScope } from "@/lib/rules-guide/premiere-partie";
import { getGameById } from "@/server/games";
import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {RulesQuarantineNotice} from "@/components/rules-guide/rules-quarantine-notice";
import { getGuestGuideShare } from "@/server/guide-share";
import { ownerGameName } from "@/server/page-titles";
import { getRulesGuide } from "@/server/rules-guide";
import { disableGuestGuideAction, renewGuestGuideAction, saveGuestGuideAction } from "./actions";
import { StepsDisclosure } from "./steps-disclosure";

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

// Au-delà, la consigne risque de dépasser deux lignes sur mobile : on
// propose de la déplier.
const CONSIGNE_COURTE = 90;

export default async function GuestGuideSharePage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const game = await getGameById(id);
  if (!game) notFound();
  if(await rawRulesQuarantined(id))return <RulesQuarantineNotice/>;
  const [stored, share] = await Promise.all([getRulesGuide(id), getGuestGuideShare(id)]);
  const back = (
    <Link
      href={`/library/${id}/guide`}
      className="-my-1 inline-flex min-h-8 w-fit items-center gap-1 rounded-md text-sm text-muted-foreground transition hover:text-foreground pointer-coarse:min-h-11"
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

  const recommended = pp.source === "livret";
  const steps = (
    <form action={saveGuestGuideAction.bind(null, id)} className="flex flex-col gap-4">
      <fieldset className="flex flex-col">
        <legend className="mb-2 text-sm text-muted-foreground">
          {recommended
            ? "Décoche les étapes que tu préfères expliquer toi-même."
            : "Coche les chapitres à faire apprendre."}
        </legend>
        <div className="divide-y border-y">
          {pp.etapes.map((e, i) => {
            const { label, Icon } = etapeKind(e);
            return (
              <div key={e.id} className="py-3">
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    name="etape"
                    value={e.id}
                    defaultChecked={checked.has(e.id)}
                    className="mt-0.5 size-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">
                      {i + 1}. {e.titre}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Icon className="size-3.5" aria-hidden />
                      {label}
                      {e.fiches.length ? ` · ${e.fiches.length} fiche${e.fiches.length > 1 ? "s" : ""}` : null}
                    </span>
                  </span>
                </label>
                {e.consigne ? (
                  // Consigne coupée à deux lignes ; « Lire toute la consigne »
                  // la déplie (hors du label : ne coche ni ne décoche l'étape).
                  <div className="mt-1 pl-8 text-sm text-muted-foreground [&:has(details[open])>p]:line-clamp-none">
                    <p className="line-clamp-2">
                      <GuideText text={e.consigne} links={links} />
                    </p>
                    {e.consigne.length > CONSIGNE_COURTE ? (
                      <details className="group">
                        <summary className="flex min-h-8 w-fit cursor-pointer items-center gap-1 rounded-md text-xs font-medium text-foreground pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                          <ChevronRight className="size-3.5 motion-safe:transition-transform group-open:rotate-90" aria-hidden />
                          <span className="group-open:hidden">Lire toute la consigne</span>
                          <span className="hidden group-open:inline">Réduire</span>
                        </summary>
                      </details>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </fieldset>
      {/* Enregistrer reste à portée du pouce pendant qu'on coche : collé au
          bas de l'écran, au-dessus de la barre de navigation du téléphone. */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex flex-col gap-2 border-t bg-ground px-4 py-3 md:bottom-0 lg:mx-0 lg:px-0">
        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-fit pointer-coarse:h-11">
          {share.code ? "Enregistrer les étapes" : "Valider et créer le lien"}
        </Button>
      </div>
    </form>
  );

  const reco = (
    <section aria-labelledby="recommandation" className="flex flex-col gap-2">
      <h2 id="recommandation" className="font-semibold">
        {recommended ? `Griotte recommande : ${pp.titre}` : "À toi de composer"}
      </h2>
      {recommended ? (
        <>
          <p className="text-sm">
            {pp.etapes.length} étapes tirées du livret, toutes cochées au départ.
            {pp.intro ? (
              <>
                {" "}
                <GuideText text={pp.intro} links={links} />
              </>
            ) : null}
          </p>
          <PremierePartieRefs guide={stored.guide} refs={pp.refs} />
          {pp.horsPerimetre.length > 0 ? (
            <div className="text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Laissé de côté par le livret</p>
              <ul className={`list-disc pl-5 ${OUT_OF_SCOPE_LIST}`}>
                {pp.horsPerimetre.map((t, i) => (
                  <li key={i}>
                    <GuideText text={t} links={links} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : (
        <p className="text-sm">
          Ce guide ne décrit pas de première partie officielle : je ne recommande rien.
          Choisis parmi les chapitres du parcours de découverte.
        </p>
      )}
    </section>
  );

  // Un même ordre partout (lecture et clavier) : le lien d'abord, à portée
  // du pouce sur téléphone ; à l'ordinateur, il devient une colonne collée à
  // gauche et la préparation (recommandation, étapes) prend la place.
  // Les marges internes complètent celles du layout pour éviter l'encoche
  // d'un téléphone en paysage.
  return (
    <div
      className={`mx-auto flex w-full max-w-2xl flex-col gap-6 py-4 pl-[max(0px,calc(env(safe-area-inset-left)-1rem))] pr-[max(0px,calc(env(safe-area-inset-right)-1rem))] lg:py-6 ${share.code ? "lg:max-w-5xl" : ""}`}
    >
      {back}

      <header className="flex items-start gap-3">
        <Mascot state="verifier" size={64} />
        <div className="min-w-0 space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Lien invité — {game.name}</h1>
          <p className="text-sm text-muted-foreground">
            Ton invité l&apos;ouvre sans compte, apprend à son rythme et garde tout le guide
            pour la table.
          </p>
        </div>
      </header>

      {sp.ok === "1" ? (
        <p role="status" className="text-sm font-medium text-teal">
          Étapes enregistrées : le lien montre ce parcours.
        </p>
      ) : null}

      {share.code ? (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-10">
          <section aria-labelledby="lien" className="flex flex-col gap-2 lg:sticky lg:top-6">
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
          <div className="flex min-w-0 flex-col gap-6">
            {reco}
            {/* Repliées sur téléphone, ouvertes d'office à l'ordinateur. */}
            <StepsDisclosure
              forceOpen={Boolean(error)}
              className="group/etapes border-t pt-4"
              summary={
                <summary className="flex min-h-11 w-fit cursor-pointer items-center gap-1 rounded-md font-semibold lg:min-h-8 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-4 motion-safe:transition-transform group-open/etapes:rotate-90" aria-hidden />
                  Modifier les étapes ({checked.size} sur {pp.etapes.length} gardées)
                </summary>
              }
            >
              <div className="mt-3">{steps}</div>
            </StepsDisclosure>
          </div>
        </div>
      ) : (
        <>
          {reco}
          <section aria-labelledby="etapes" className="flex flex-col gap-2">
            <h2 id="etapes" className="font-semibold">
              Les étapes à partager
            </h2>
            {steps}
          </section>
        </>
      )}
    </div>
  );
}