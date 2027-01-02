// Rendu du contenu d'un guide des règles : texte en ligne et blocs typés.
//
// Server Components. Le texte passe par parseInline → segments → éléments
// React : aucun HTML n'est construit à partir du contenu importé.
//
// Un bloc qui ne s'applique pas à la partie décrite dans la barre de
// contexte (format v2 : bloc.joueurs, bloc.modes) reste affiché, atténué,
// avec un badge qui dit pourquoi : on ne cache jamais une règle.
//
// Sans rien changer au JSON, l'affichage met en forme ce qu'il reconnaît :
//   - des paragraphes qui s'ouvrent sur « **Terme** : » ou « **Terme.** »
//     forment une liste « terme → explication » ;
//   - « **Conseil** : … » ou « **Astuce** : … » devient un encadré vert ;
//   - sur une fiche, la couleur de sa catégorie (`accent`) colore les
//     numéros d'étapes, les termes, les intertitres et les suites.
//
// Format 3 : cinq blocs de mise en forme (titre, encadre, suite, chiffres,
// points) et le surligné ==texte==.

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Asterisk,
  ChevronRight,
  GitFork,
  Info,
  KeyRound,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";
import { isTipTerm, parseInline, splitLead } from "@/lib/rules-guide/inline";
import { blockMismatch, mismatchLabel, type GuideContext } from "@/lib/rules-guide/context";
import type { GuideBlock } from "@/lib/validation/rules-guide";
import { cn } from "@/lib/utils";
import { ficheHref, type GuideLinks } from "./guide-links";
import { GuideIcon } from "./guide-icon";

export function GuideText({ text, links }: { text: string; links: GuideLinks }) {
  return (
    <>
      {parseInline(text).map((seg, i) => {
        const node =
          seg.kind === "text" ? (
            seg.text
          ) : links.restrictToTitles && !Object.hasOwn(links.titles,seg.id) ? (
            <span className="text-muted-foreground" title="Fiche associée non vérifiée">{(!links.hideUnavailableLabels && seg.label) || "Fiche associée (indisponible)"}</span>
          ) : (
            <Link
              href={ficheHref(links, seg.id)}
              className="font-medium text-[color:var(--guide-link)] underline decoration-current underline-offset-2 hover:decoration-2"
            >
              {seg.label ?? links.titles[seg.id] ?? seg.id}
            </Link>
          );
        const inner = seg.bold ? <strong>{node}</strong> : node;
        // Le surligné (v3) : un trait de feutre moutarde, le texte garde sa
        // couleur.
        return seg.mark ? (
          <mark
            key={i}
            className="rounded-sm bg-[var(--guide-highlight)] px-0.5 text-inherit [box-decoration-break:clone]"
          >
            {inner}
          </mark>
        ) : (
          <span key={i}>{inner}</span>
        );
      })}
    </>
  );
}

/** La couleur d'une catégorie (fond et texte lisible dessus). */
export type GuideAccent = { bg: string; fg: string };

/** Un paragraphe « **Terme** : explication » reconnu dans les blocs. */
type TermLine = { term: string; rest: string };

/**
 * Ce qu'on affiche, dans l'ordre : un bloc tel quel, une suite de lignes
 * « terme → explication » (paragraphes consécutifs), ou un conseil.
 */
type Item =
  | { kind: "block"; block: GuideBlock; reasons: string[] }
  | { kind: "terms"; lines: TermLine[] }
  | { kind: "tip"; line: TermLine };

function toItems(blocks: GuideBlock[], context?: GuideContext): Item[] {
  const items: Item[] = [];
  for (const block of blocks) {
    const reasons = context ? blockMismatch(block, context) : [];
    const lead = block.t === "p" && reasons.length === 0 ? splitLead(block.x) : null;
    if (!lead) {
      items.push({ kind: "block", block, reasons });
      continue;
    }
    if (isTipTerm(lead.term)) {
      items.push({ kind: "tip", line: lead });
      continue;
    }
    const last = items[items.length - 1];
    if (last?.kind === "terms") last.lines.push(lead);
    else items.push({ kind: "terms", lines: [lead] });
  }
  return items;
}

export function GuideBlocks({
  blocks,
  links,
  context,
  accent,
}: {
  blocks: GuideBlock[];
  links: GuideLinks;
  /** La partie décrite dans la barre de contexte, s'il y en a une. */
  context?: GuideContext;
  /** La couleur de la catégorie de la fiche, s'il y en a une. */
  accent?: GuideAccent;
}) {
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-relaxed">
      {toItems(blocks, context).map((item, i) => {
        if (item.kind === "terms") {
          return <TermList key={i} lines={item.lines} links={links} accent={accent} />;
        }
        if (item.kind === "tip") return <TipNote key={i} line={item.line} links={links} />;
        const { block: b, reasons } = item;
        if (reasons.length === 0) return <Block key={i} block={b} links={links} accent={accent} />;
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

/**
 * Des paragraphes « **Terme** : explication » : une carte, une ligne par
 * terme, le terme en pastille à la couleur de la catégorie.
 */
function TermList({
  lines,
  links,
  accent,
}: {
  lines: TermLine[];
  links: GuideLinks;
  accent?: GuideAccent;
}) {
  return (
    <dl className="divide-y divide-border rounded-xl bg-card shadow-paper">
      {lines.map((line, i) => (
        <div key={i} className="flex flex-col gap-1 px-3 py-2.5">
          <dt>
            <span
              className={cn(
                "inline-block rounded-md px-2 py-0.5 text-sm font-bold",
                !accent && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100",
              )}
              style={accent ? { backgroundColor: accent.bg, color: accent.fg } : undefined}
            >
              {line.term}
            </span>
          </dt>
          <dd>
            <GuideText text={line.rest} links={links} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** « **Conseil du livret** : … » : un encadré vert, le terme pour titre. */
function TipNote({ line, links }: { line: TermLine; links: GuideLinks }) {
  return (
    <div
      role="note"
      className="rounded-lg border border-sapin-300 bg-sapin-50 px-3 py-2 text-sapin-950 dark:border-sapin-800 dark:bg-sapin-950 dark:text-sapin-100"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase text-sapin-800 dark:text-sapin-300">
        <Lightbulb className="size-3.5" aria-hidden />
        {line.term}
      </p>
      <p className="mt-1">
        <GuideText text={line.rest} links={links} />
      </p>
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

function Block({
  block,
  links,
  accent,
}: {
  block: GuideBlock;
  links: GuideLinks;
  accent?: GuideAccent;
}) {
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
              <StepBadge accent={accent}>{i + 1}</StepBadge>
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
              <StepBadge accent={accent}>{i + 1}</StepBadge>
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
    case "titre":
      return (
        <h3
          className="mt-2 flex items-center gap-2 font-heading text-lg leading-tight font-extrabold"
          style={accent ? { color: inkOf(accent) } : undefined}
        >
          {block.icone ? (
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg",
                !accent && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100",
              )}
              style={accent ? { backgroundColor: accent.bg, color: accent.fg } : undefined}
            >
              <GuideIcon name={block.icone} className="size-4" />
            </span>
          ) : null}
          <span>
            <GuideText text={block.x} links={links} />
          </span>
        </h3>
      );
    case "encadre":
      return <CalloutBlock block={block} links={links} />;
    case "suite":
      return <SequenceBlock block={block} links={links} accent={accent} />;
    case "chiffres":
      return (
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {block.x.map((c, i) => (
            <div key={i} className="flex flex-col rounded-xl bg-card p-3 shadow-paper">
              <dt className="order-2 text-sm text-muted-foreground">
                <GuideText text={c.label} links={links} />
              </dt>
              <dd
                className="order-1 font-heading text-3xl leading-none font-extrabold"
                style={accent ? { color: inkOf(accent) } : undefined}
              >
                {c.valeur}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "points":
      return (
        <ul className="flex flex-col gap-2">
          {block.x.map((p, i) => (
            <li key={i} className="flex items-start gap-3">
              <span
                className={cn(
                  "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                  !accent && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100",
                )}
                style={accent ? { backgroundColor: accent.bg, color: accent.fg } : undefined}
              >
                <GuideIcon name={p.icone} className="size-4" />
              </span>
              <div className="min-w-0">
                <GuideText text={p.x} links={links} />
              </div>
            </li>
          ))}
        </ul>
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
              <span className="mr-1 rounded bg-teal px-1.5 py-0.5 text-xs font-extrabold tracking-wide text-teal-foreground uppercase">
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

/**
 * La couleur d'une catégorie, en texte sur la page : la couleur elle-même si
 * elle est assez foncée, sinon le texte qu'on poserait dessus. En sombre,
 * le texte courant (une couleur foncée y disparaîtrait).
 */
function inkOf(accent: GuideAccent): string {
  const ink = accent.fg === "#2a211b" ? accent.fg : accent.bg;
  return `light-dark(${ink}, var(--foreground))`;
}

const CALLOUT: Record<
  Extract<GuideBlock, { t: "encadre" }>["ton"],
  { label: string; icon: LucideIcon; className: string; labelClassName: string }
> = {
  regle: {
    label: "Règle clé",
    icon: KeyRound,
    className:
      "border-vermillon-300 bg-vermillon-50 text-vermillon-950 dark:border-vermillon-800 dark:bg-vermillon-950 dark:text-vermillon-100",
    labelClassName: "text-vermillon-800 dark:text-vermillon-300",
  },
  astuce: {
    label: "Astuce",
    icon: Lightbulb,
    className:
      "border-sapin-300 bg-sapin-50 text-sapin-950 dark:border-sapin-800 dark:bg-sapin-950 dark:text-sapin-100",
    labelClassName: "text-sapin-800 dark:text-sapin-300",
  },
  info: {
    label: "À savoir",
    icon: Info,
    className:
      "border-ardoise-300 bg-ardoise-50 text-ardoise-950 dark:border-ardoise-800 dark:bg-ardoise-950 dark:text-ardoise-100",
    labelClassName: "text-ardoise-800 dark:text-ardoise-300",
  },
  exception: {
    label: "Exception",
    icon: Asterisk,
    className:
      "border-prune-300 bg-prune-50 text-prune-950 dark:border-prune-800 dark:bg-prune-950 dark:text-prune-100",
    labelClassName: "text-prune-800 dark:text-prune-300",
  },
};

/** v3 — Un encadré coloré selon son ton, son titre ou le libellé du ton. */
function CalloutBlock({
  block,
  links,
}: {
  block: Extract<GuideBlock, { t: "encadre" }>;
  links: GuideLinks;
}) {
  const tone = CALLOUT[block.ton];
  const Icon = tone.icon;
  return (
    <div role="note" className={cn("rounded-lg border px-3 py-2", tone.className)}>
      <p
        className={cn(
          "flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase",
          tone.labelClassName,
        )}
      >
        <Icon className="size-3.5" aria-hidden />
        {block.titre ?? tone.label}
      </p>
      {Array.isArray(block.x) ? (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {block.x.map((item, i) => (
            <li key={i}>
              <GuideText text={item} links={links} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1">
          <GuideText text={block.x} links={links} />
        </p>
      )}
    </div>
  );
}

/**
 * v3 — Une suite ordonnée : des pastilles numérotées reliées par des
 * chevrons, qui passent à la ligne au besoin.
 */
function SequenceBlock({
  block,
  links,
  accent,
}: {
  block: Extract<GuideBlock, { t: "suite" }>;
  links: GuideLinks;
  accent?: GuideAccent;
}) {
  return (
    <figure className="flex flex-col gap-2">
      {block.titre ? (
        <figcaption className="text-sm font-semibold">
          <GuideText text={block.titre} links={links} />
        </figcaption>
      ) : null}
      <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
        {block.x.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 ? <ChevronRight className="size-4 text-muted-foreground" aria-hidden /> : null}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-card py-1 pr-3 pl-1 text-sm shadow-paper">
              <span
                aria-hidden
                className={cn(
                  "flex size-6 items-center justify-center rounded-full text-xs font-extrabold",
                  !accent && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100",
                )}
                style={accent ? { backgroundColor: accent.bg, color: accent.fg } : undefined}
              >
                {i + 1}
              </span>
              <GuideText text={item} links={links} />
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function StepBadge({ children, accent }: { children: React.ReactNode; accent?: GuideAccent }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full font-heading text-base font-extrabold",
        !accent && "bg-mustard-100 text-mustard-900 dark:bg-mustard-900/50 dark:text-mustard-100",
      )}
      style={accent ? { backgroundColor: accent.bg, color: accent.fg } : undefined}
    >
      {children}
    </span>
  );
}
