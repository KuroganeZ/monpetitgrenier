// Rendu du contenu d'un guide des règles : texte en ligne et blocs typés.
//
// Server Components. Le texte passe par parseInline → segments → éléments
// React : aucun HTML n'est construit à partir du contenu importé.

import Link from "next/link";
import { AlertTriangle, Lightbulb } from "lucide-react";
import { parseInline } from "@/lib/rules-guide/inline";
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

export function GuideBlocks({ blocks, links }: { blocks: GuideBlock[]; links: GuideLinks }) {
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
      {blocks.map((b, i) => (
        <Block key={i} block={b} links={links} />
      ))}
    </div>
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
  }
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
