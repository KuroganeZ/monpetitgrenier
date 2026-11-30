// Rendu du contenu d'un guide des règles : texte en ligne et blocs typés.
//
// Server Components. Le texte passe par parseInline → segments → éléments
// React : aucun HTML n'est construit à partir du contenu importé.
//
// Un bloc qui ne s'applique pas à la partie décrite dans la barre de
// contexte (format v2 : bloc.joueurs, bloc.modes) reste affiché, atténué,
// avec un badge qui dit pourquoi : on ne cache jamais une règle.

import Link from "next/link";
import { AlertTriangle, ArrowRight, GitFork, Lightbulb } from "lucide-react";
import { parseInline } from "@/lib/rules-guide/inline";
import { blockMismatch, mismatchLabel, type GuideContext } from "@/lib/rules-guide/context";
import type { GuideBlock } from "@/lib/validation/rules-guide";
import { ficheHref, type GuideLinks } from "./guide-links";

export function GuideText({ text, links }: { text: string; links: GuideLinks }) {
  return (
    <>
      {parseInline(text).map((seg, i) => {
        const node =
          seg.kind === "text" ? (
            seg.text
          ) : (
            <Link
              href={ficheHref(links, seg.id)}
              className="font-medium text-mustard-800 underline decoration-mustard-400 underline-offset-2 hover:decoration-2 dark:text-mustard-300"
            >
              {seg.label ?? links.titles[seg.id] ?? seg.id}
            </Link>
          );
        return seg.bold ? <strong key={i}>{node}</strong> : <span key={i}>{node}</span>;
      })}
    </>
  );
}

export function GuideBlocks({
  blocks,
  links,
  context,
}: {
  blocks: GuideBlock[];
  links: GuideLinks;
  /** La partie décrite dans la barre de contexte, s'il y en a une. */
  context?: GuideContext;
}) {
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
      {blocks.map((b, i) => {
        const reasons = context ? blockMismatch(b, context) : [];
        if (reasons.length === 0) return <Block key={i} block={b} links={links} />;
        return (
          <div key={i} className="flex flex-col gap-1.5">
            <OffContextBadge reasons={reasons} />
            {/* Atténué par la couleur (désaturé, liseré pointillé), pas par
                la transparence : le texte garde un contraste lisible. */}
            <div className="rounded-lg border border-dashed border-muted-foreground/40 p-2 text-muted-foreground grayscale">
              <Block block={b} links={links} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** « Ne s'applique pas à 3 joueurs » : pourquoi un élément est atténué. */
export function OffContextBadge({ reasons }: { reasons: string[] }) {
  return (
    <span className="w-fit rounded-full border border-dashed border-muted-foreground/50 bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      {mismatchLabel(reasons)}
    </span>
  );
}

function Block({ block, links }: { block: GuideBlock; links: GuideLinks }) {
  switch (block.t) {
    case "p":
      return (
        <p>
          <GuideText text={block.x} links={links} />
        </p>
      );
    case "ul":
      return (
        <ul className="list-disc space-y-1 pl-5">
          {block.x.map((item, i) => (
            <li key={i}>
              <GuideText text={item} links={links} />
            </li>
          ))}
        </ul>
      );
    // Les étapes, numérotées ou nommées : une carte chacune, pour suivre
    // l'ordre du doigt à la table.
    case "ol":
      return (
        <ol className="flex flex-col gap-2">
          {block.x.map((item, i) => (
            <li key={i} className="flex gap-3 rounded-xl bg-card p-3 shadow-paper">
              <StepBadge>{i + 1}</StepBadge>
              <div className="min-w-0 pt-0.5">
                <GuideText text={item} links={links} />
              </div>
            </li>
          ))}
        </ol>
      );
    case "steps":
      return (
        <ol className="flex flex-col gap-2">
          {block.x.map((step, i) => (
            <li key={i} className="flex gap-3 rounded-xl bg-card p-3 shadow-paper">
              <StepBadge>{i + 1}</StepBadge>
              <div className="min-w-0 pt-0.5">
                <p className="font-bold">{step.k}</p>
                <GuideText text={step.x} links={links} />
              </div>
            </li>
          ))}
        </ol>
      );
    case "warn":
      return (
        <div
          role="note"
          className="flex gap-2 rounded-lg border border-mustard-300 bg-mustard-50 px-3 py-2 text-mustard-950 dark:border-mustard-800 dark:bg-mustard-950 dark:text-mustard-100"
        >
          <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden />
          <p>
            <strong>Attention : </strong>
            <GuideText text={block.x} links={links} />
          </p>
        </div>
      );
    case "ex": {
      const paragraphs = Array.isArray(block.x) ? block.x : [block.x];
      return (
        <div role="note" className="rounded-lg border-l-4 border-sky-400 bg-sky-50/60 px-3 py-2 dark:border-sky-700 dark:bg-sky-950/40">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sky-800 dark:text-sky-300">
            <Lightbulb className="size-3.5" aria-hidden />
            {block.o === "l" ? "Exemple du livret (reformulé)" : "Exemple"}
          </p>
          {paragraphs.map((p, i) => (
            <p key={i} className="mt-1">
              <GuideText text={p} links={links} />
            </p>
          ))}
        </div>
      );
    }
    case "table":
      return (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {block.head.map((h, i) => (
                  <th key={i} scope="col" className="px-3 py-2 font-semibold">
                    <GuideText text={h} links={links} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) =>
                    c === 0 ? (
                      <th key={c} scope="row" className="px-3 py-2 font-medium">
                        <GuideText text={cell} links={links} />
                      </th>
                    ) : (
                      <td key={c} className="px-3 py-2">
                        <GuideText text={cell} links={links} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "iconographie":
      return <IconographyBlock block={block} links={links} />;
    case "arbre":
      return <DecisionTreeBlock block={block} links={links} />;
  }
}

/**
 * v2 — Les symboles du matériel : une tuile par symbole, le symbole en
 * grand. Deux colonnes dès que la place le permet.
 */
function IconographyBlock({
  block,
  links,
}: {
  block: Extract<GuideBlock, { t: "iconographie" }>;
  links: GuideLinks;
}) {
  return (
    <ul aria-label="Symboles" className="grid gap-2 sm:grid-cols-2">
      {block.items.map((item, i) => (
        <li key={i} className="flex items-start gap-3 rounded-xl bg-card p-3 shadow-paper">
          <span
            aria-hidden
            className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-2xl leading-none font-bold"
          >
            {item.symbole}
          </span>
          <div className="min-w-0">
            <p className="font-bold">
              <span className="sr-only">Symbole {item.symbole} : </span>
              {item.nom}
            </p>
            <p className="text-sm">
              <GuideText text={item.effet} links={links} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * v2 — Un arbre de décision : la situation, puis chaque branche « Si … »
 * → « Alors … ». En colonne au téléphone, sur une ligne dès la tablette.
 */
function DecisionTreeBlock({
  block,
  links,
}: {
  block: Extract<GuideBlock, { t: "arbre" }>;
  links: GuideLinks;
}) {
  return (
    <figure className="flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-paper">
      <figcaption className="flex items-start gap-2 font-bold">
        <GitFork className="mt-1 size-4 shrink-0 text-mustard-700 dark:text-mustard-300" aria-hidden />
        <span>
          <GuideText text={block.racine} links={links} />
        </span>
      </figcaption>
      <ul className="flex flex-col gap-2">
        {block.branches.map((branch, i) => (
          <li
            key={i}
            className="grid gap-1 rounded-lg bg-muted/60 p-2.5 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-3"
          >
            <p>
              <span className="mr-1 rounded bg-mustard-200 px-1.5 py-0.5 text-xs font-extrabold tracking-wide text-mustard-950 uppercase">
                Si
              </span>
              <GuideText text={branch.condition} links={links} />
            </p>
            <ArrowRight className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
            <p>
              <span className="mr-1 rounded bg-teal px-1.5 py-0.5 text-xs font-extrabold tracking-wide text-white uppercase dark:text-ink">
                Alors
              </span>
              <GuideText text={branch.resultat} links={links} />
            </p>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function StepBadge({ children }: { children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mustard-100 font-heading text-base font-extrabold text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100"
    >
      {children}
    </span>
  );
}
