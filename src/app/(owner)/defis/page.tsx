// « Défis » (/defis) : les objectifs de l'année et où on en est.
//
// Défis prédéfinis, calculés à la volée par lib/challenges à partir du
// journal, des soirées et des notes : rien à configurer. Chaque carte dit
// ce qui reste à faire, avec des liens vers les jeux à sortir.
// Ouverte depuis « Plus » et depuis l'encart de l'accueil.

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ChallengeMedal } from "@/components/challenges/challenge-medal";
import { ChallengeProgress } from "@/components/challenges/challenge-progress";
import { parisYear, type Challenge } from "@/lib/challenges";
import { cn } from "@/lib/utils";
import { getChallenges } from "@/server/challenges";

export const metadata: Metadata = {
  title: "Défis — Mon Petit Grenier",
};

export default async function DefisPage() {
  // Server Component : rendu par requête, lire l'heure ici est correct.
  const now = new Date();
  const challenges = await getChallenges(now);
  // Les défis atteints en dernier : ce qui reste à faire d'abord.
  const ordered = [
    ...challenges.filter((c) => !c.done),
    ...challenges.filter((c) => c.done),
  ];
  const doneCount = challenges.filter((c) => c.done).length;

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title">
          <Target className="size-7 text-primary" aria-hidden />
          Défis {parisYear(now)}
        </h1>
        <p className="text-muted-foreground">
          {doneCount > 0
            ? `${doneCount} défi${doneCount > 1 ? "s" : ""} atteint${doneCount > 1 ? "s" : ""} sur ${challenges.length}. `
            : ""}
          Ils se remplissent tout seuls, au fil des parties et des soirées.
        </p>
      </header>

      <ul className="grid gap-3 md:grid-cols-2">
        {ordered.map((c) => (
          <li key={c.id}>
            <ChallengeCard challenge={c} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChallengeCard({ challenge: c }: { challenge: Challenge }) {
  const remaining = Math.max(0, c.target - c.progress);

  return (
    <section
      aria-labelledby={`defi-${c.id}`}
      className={cn(
        "flex h-full flex-col gap-3 rounded-xl border p-4",
        c.done
          ? "border-sapin-200 bg-sapin-50 dark:border-sapin-300/35 dark:bg-sapin-300/10"
          : "bg-card shadow-xs",
      )}
    >
      <div>
        <h2
          id={`defi-${c.id}`}
          className="flex items-center gap-1.5 font-heading text-lg leading-tight font-bold"
        >
          {c.done ? (
            <ChallengeMedal id={c.id} title={c.title} />
          ) : null}
          {c.title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
      </div>

      <ChallengeProgress challenge={c} />

      {c.done ? (
        <p className="text-sm font-medium text-sapin-800 dark:text-sapin-200">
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
                <li key={t.id}>
                  <Link
                    href={t.href}
                    className="inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border bg-background px-3 text-sm transition hover:bg-muted"
                  >
                    <span className="truncate">{t.label}</span>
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
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-1")}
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
