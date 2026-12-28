// « Défis » (/defis) : les objectifs de l'année et où on en est.
//
// Défis prédéfinis, calculés à la volée par lib/challenges à partir du
// journal, des soirées et des notes : rien à configurer. Chaque carte dit
// ce qui reste à faire, avec des liens vers les jeux à sortir.
// Ouverte depuis « Plus » et depuis l'encart de l'accueil.

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { JournalHeading, JournalNav } from "@/components/journal/journal-chrome";
import { Mascot } from "@/components/shared/mascot";
import { buttonVariants } from "@/components/ui/button";
import { ChallengeMedal } from "@/components/challenges/challenge-medal";
import { ChallengeProgress } from "@/components/challenges/challenge-progress";
import { parisYear, type Challenge } from "@/lib/challenges";
import { cn } from "@/lib/utils";
import { getChallenges } from "@/server/challenges";

export const metadata: Metadata = {
  title: "Défis — Mon Petit Grenier",
};

type Filter = "all" | "active" | "done";

export default async function DefisPage({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const now = new Date();
  const challenges = await getChallenges(now);
  // Les défis atteints en dernier : ce qui reste à faire d'abord.
  const ordered = [
    ...challenges.filter((c) => !c.done),
    ...challenges.filter((c) => c.done),
  ];
  const doneCount = challenges.filter((c) => c.done).length;

  const raw = (await searchParams).etat;
  const filter: Filter = raw === "active" || raw === "done" ? raw : "all";
  const visible = ordered.filter(c => filter === "all" || (filter === "done") === c.done);
  const tabs: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "Tous", count: challenges.length },
    { value: "active", label: "En cours", count: challenges.length - doneCount },
    { value: "done", label: "Terminés", count: doneCount },
  ];
  return (
    <div className="min-w-0 space-y-5 py-4">
      <JournalNav current="/defis" />
      <JournalHeading title={`Défis ${parisYear(now)}`} description="Des objectifs qui aident à redécouvrir tes jeux, sans notification ni pression." />
      <section aria-label="Aperçu de tes défis" className="flex items-center gap-3 rounded-xl border bg-secondary p-4 text-secondary-foreground sm:gap-5">
        <Mascot state={doneCount ? "reussir" : "rassurer"} size={80} />
        <div className="min-w-0 flex-1">
          <p className="font-display text-3xl leading-none font-bold tabular-nums text-primary">{doneCount} / {challenges.length}</p>
          <p className="mt-1 text-sm font-semibold">défi{doneCount !== 1 ? "s" : ""} accompli{doneCount !== 1 ? "s" : ""}</p>
          <div role="progressbar" aria-label="Défis terminés" aria-valuemin={0} aria-valuemax={challenges.length || 1} aria-valuenow={doneCount} className="mt-3 h-2.5 rounded-full bg-card overflow-hidden">
            <div className="h-full rounded-full bg-teal" style={{ width: `${challenges.length ? doneCount / challenges.length * 100 : 0}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Ils se remplissent tout seuls au fil des parties, des notes et des soirées.</p>
        </div>
      </section>
      <nav aria-label="Filtrer les défis" className="flex flex-wrap gap-2">
        {tabs.map(t => <Link key={t.value} href={t.value === "all" ? "/defis" : `/defis?etat=${t.value}`} aria-current={filter === t.value ? "page" : undefined}
          className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold", filter === t.value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted")}>
          {t.label} <span className="tabular-nums">{t.count}</span>
        </Link>)}
      </nav>
      {visible.length ? <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {visible.map(c => <li key={c.id}><ChallengeCard challenge={c} /></li>)}
      </ul> : <EmptyState icon={Target} title={filter === "done" ? "Pas encore de défi terminé" : "Aucun défi ici"}
        description="Les défis progressent avec tes parties. Tu peux reprendre tranquillement."
        action={<Link href="/defis" className={buttonVariants({ variant: "outline" })}>Voir tous les défis</Link>} />}
    </div>
  );
}

function ChallengeCard({ challenge: c }: { challenge: Challenge }) {
  const remaining = Math.max(0, c.target - c.progress);

  return (
    <section
      aria-labelledby={`defi-${c.id}`}
      className={cn(
        "flex h-full min-w-0 flex-col gap-3 rounded-xl border p-4 sm:p-5",
        c.done
          ? "border-teal bg-card"
          : "bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg border bg-secondary text-secondary-foreground">{c.done ? <ChallengeMedal /> : <Target className="size-5" aria-hidden />}</span>
        <div className="min-w-0">
        <h2
          id={`defi-${c.id}`}
          className="font-heading text-lg leading-tight font-bold wrap-anywhere"
        >
          {c.title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
        <p className="mt-1 text-xs text-muted-foreground">{c.yearly ? "Cette année" : "Toute la collection"}</p>
        </div>
      </div>

      <ChallengeProgress challenge={c} />

      {c.done ? (
        <p className="text-sm font-bold text-teal">
          Défi atteint. Bien joué !
        </p>
      ) : (
        <div className="space-y-2 text-sm">
          <p className="font-medium">
            {remainingLabel(c, remaining)}
          </p>
          {c.todo.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5">
              {c.todo.map((t) => (
                <li key={t.id} className="min-w-0 max-w-full">
                  <Link
                    href={t.href}
                    className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border bg-background px-3 text-sm hover:bg-muted"
                  >
                    <span className="min-w-0 wrap-anywhere">{t.label}</span>
                    {t.detail ? (
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {t.detail}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
              {c.todoMore > 0 ? (
                <li className="inline-flex min-h-9 items-center px-1 text-xs text-muted-foreground">
                  et {c.todoMore} autre{c.todoMore > 1 ? "s" : ""}
                </li>
              ) : null}
            </ul>
          ) : c.todoEmpty && !c.action ? (
            <p className="text-muted-foreground">{c.todoEmpty}</p>
          ) : null}
          {c.action ? (
            <Link
              href={c.action.href}
              className={cn(buttonVariants({ variant: "outline", size: "default" }), "mt-1")}
            >
              {c.action.label}
              <ArrowRight />
            </Link>
          ) : null}
        </div>
      )}
    </section>
  );
}

/** « Plus que 2 jeux à sortir », selon le défi. */
function remainingLabel(c: Challenge, remaining: number): string {
  const plural = remaining > 1 ? "s" : "";
  switch (c.id) {
    case "jamais-joues":
      return c.todo.length > 0
        ? `Plus que ${remaining} jeu${remaining > 1 ? "x" : ""} à découvrir. Pourquoi pas :`
        : `Plus que ${remaining} jeu${remaining > 1 ? "x" : ""} à découvrir.`;
    case "dix-fois-dix":
      return c.todo.length > 0
        ? `Encore ${remaining} jeu${remaining > 1 ? "x" : ""} à jouer 10 fois. Les mieux partis :`
        : `Encore ${remaining} jeu${remaining > 1 ? "x" : ""} à jouer 10 fois.`;
    case "variete":
      return c.todo.length > 0
        ? `Encore ${remaining} jeu${remaining > 1 ? "x" : ""} à sortir. Pas encore joués cette année :`
        : `Encore ${remaining} jeu${remaining > 1 ? "x" : ""} à sortir.`;
    case "soirees":
      return c.todo.length > 0
        ? `Encore ${remaining} soirée${plural}. Déjà prévue${c.todo.length + c.todoMore > 1 ? "s" : ""} :`
        : `Encore ${remaining} soirée${plural}. ${c.todoEmpty ?? ""}`;
    case "tout-noter":
      return `Encore ${remaining} jeu${remaining > 1 ? "x" : ""} sans note.`;
    case "nouveautes":
      return `Encore ${remaining} nouveauté${plural} à étrenner :`;
  }
}
