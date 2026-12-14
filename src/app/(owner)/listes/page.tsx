// Mes listes — ce qui n'est pas (ou pas seulement) sur l'étagère : les
// jeux prêtés, les extensions et les jeux partis.
//
// « Possédés » n'a pas d'onglet : c'est la ludothèque. Un onglet de plus
// n'y ajouterait rien.
//
// Onglets = liens (?liste=…), comme sur la fiche jeu : chaque liste a son
// adresse, et la page marche sans JavaScript. <nav> + aria-current plutôt
// que role="tablist" : l'URL change, c'est de la navigation.

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { journalLinks, ownedBoxes, wishes, listExtensionGroups, listPartedGames } from "@/server/lists";
import { changeList } from "./actions";
import { journalKey } from "@/lib/play-journal";
import { formatFullDate } from "@/lib/format-date";
import { loanAge } from "@/lib/loans";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ExtensionGroups } from "@/components/lists/extension-groups";
import { LoanList } from "@/components/lists/loan-list";
import { PartedList } from "@/components/lists/parted-list";
import { LIST_KEYS, LIST_LABELS, listHref, parseListParam } from "@/lib/lists";
import { listActiveLoans } from "@/server/loans";
import {
  bringGameBackAction,
  returnLoanAction,
} from "@/app/(owner)/library/[id]/actions";

export const metadata = {
  title: "Mes listes — Mon Petit Grenier",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ListsPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { liste, q, etat } = await searchParams;
  const active = parseListParam(liste);
  const query = typeof q === "string" ? q.trim() : "";
  const matches = (name: string) => journalKey(name).includes(journalKey(query));
  // Toutes les listes à chaque fois : leurs compteurs s'affichent sur les
  // onglets. Des requêtes légères, en parallèle.
  const [loans, groups, parted, wanted, boxes, sources] = await Promise.all([
    listActiveLoans(),
    listExtensionGroups(),
    listPartedGames(),
    wishes(session.user.id),
    ownedBoxes(),
    active === "achats" ? journalLinks() : Promise.resolve([]),
  ]);
  const now = new Date();
  const older = loans.filter(l => loanAge(l.lentAt, now).overdue).length;
  const showSearch = active !== "extensions";
  const sorted = [...boxes].sort((a,b) => a.name.localeCompare(b.name, "fr"));
  const counts = {
    envies: wanted.length,
    achats: boxes.length,
    prets: loans.length,
    extensions: groups.reduce((n, g) => n + g.extensions.length, 0),
    partis: parted.length,
  };

  return (
    <div className="flex flex-col gap-5 py-4 lg:py-6">
      <header className="space-y-4 rounded-3xl bg-cherry p-5 text-[#fff9ed]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-serif text-3xl">Mes listes</h1>
          <Link href="/library/new" className="rounded-xl bg-griotte px-4 py-3 text-sm font-bold text-griotte-foreground">Ajouter un jeu</Link>
        </div>
        <p>{boxes.length} jeux de base · {loans.length} prêts en cours · {wanted.length} envies</p>
        {older > 0 && <Link className="block text-cream underline" href="/listes">Prêts de plus de 30 jours ({older})</Link>}
      </header>

      <nav aria-label="Listes" className="rounded-xl border bg-card p-1">
        <ul className="flex flex-wrap gap-1">
          {LIST_KEYS.map((key) => {
            const isActive = key === active;
            return (
              <li key={key} className="grow">
                <Link
                  href={listHref(key)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    // 44 px : seuil de confort tactile. Sous 360 px, les
                    // trois compteurs passent sous leur libellé, ensemble.
                    "flex min-h-11 items-center justify-center gap-1 rounded-lg px-1 py-1 text-[13px] font-medium transition max-[359px]:flex-col max-[359px]:gap-0.5 sm:gap-1.5 sm:px-3 sm:text-sm",
                    isActive
                      ? "bg-mustard-100 text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-100"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted",
                  )}
                >
                  {LIST_LABELS[key]}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums",
                      isActive
                        ? "bg-mustard-200 text-mustard-900 dark:bg-mustard-300/25 dark:text-mustard-50"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {counts[key]}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {etat && <p role="status" className="rounded-xl border bg-card p-3">{etat === "ok" ? "Liste mise à jour." : "Modification impossible. Vérifie les informations et réessaie."}</p>}
      {showSearch && <form action="/listes" method="get" className="flex gap-2">
        <input type="hidden" name="liste" value={active} />
        <input key={active + query} name="q" defaultValue={query} aria-label="Rechercher dans la liste" placeholder={active === "prets" ? "Jeu ou emprunteur" : "Nom du jeu"} className="h-11 min-w-0 flex-1 rounded-xl border bg-card px-3" />
        <button className="rounded-xl border px-3 text-sm font-semibold">Chercher</button>
      </form>}
      {query && <Link href={listHref(active)} className="text-sm underline">Effacer la recherche</Link>}
      <div key={active + query} className="space-y-4 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1">
        {active === "prets" && (query && !loans.some(l => matches(l.game.name + " " + l.player.name)) ? <p>Aucun prêt trouvé.</p> :
          <LoanList loans={loans.filter(l => matches(l.game.name + " " + l.player.name))} returnAction={returnLoanAction} />)}
        {active === "partis" && <>
          <h2 className="font-serif text-2xl">Jeux vendus ou donnés</h2>
          <p className="text-sm text-muted-foreground">Les parties restent dans ton journal. Une boîte de retour peut retrouver sa place dans la ludothèque.</p>
          {query && !parted.some(g => matches(g.name)) ? <p>Aucun jeu trouvé.</p> :
            <PartedList games={parted.filter(g => matches(g.name))} bringBackAction={bringGameBackAction} />}
        </>}
        {active === "extensions" && <ExtensionGroups groups={groups} />}
        {active === "envies" && <>
          <h2 className="font-serif text-2xl">Mes envies</h2>
          <form action={changeList} className="flex gap-2">
            <input type="hidden" name="op" value="add" />
            <input name="title" required maxLength={150} aria-label="Titre souhaité" placeholder="Un jeu à découvrir" className="h-12 min-w-0 flex-1 rounded-xl border bg-card px-3" />
            <button className="rounded-xl bg-griotte px-4 font-bold text-griotte-foreground">Ajouter</button>
          </form>
          {!wanted.some(w => matches(w.title)) && <p>{query ? "Aucune envie trouvée." : "Tes envies sont privées et ne comptent pas dans ta ludothèque."}</p>}
          {wanted.filter(w => matches(w.title)).map(w => {
            const found = boxes.find(b => journalKey(b.name) === w.key);
            return <article key={w.id} className="rounded-2xl border bg-card p-4">
              <h3 className="font-semibold wrap-anywhere">{w.title}</h3>
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <Link className="py-3 underline" href={found ? "/library/" + found.id : "/library/new?titre=" + encodeURIComponent(w.title)}>
                  {found ? "Voir la boîte du même nom" : "Ajouter à la ludothèque"}
                </Link>
                <form action={changeList}>
                  <input type="hidden" name="op" value="remove" />
                  <input type="hidden" name="id" value={w.id} />
                  <button className="py-3">Retirer des envies</button>
                </form>
              </div>
            </article>;
          })}
        </>}
        {active === "achats" && <>
          <h2 className="font-serif text-2xl">Joués hors collection</h2>
          <p className="text-sm text-muted-foreground">Choisis la boîte qui correspond à ton édition. Les parties gardent dates, scores et souvenirs. Tu peux annuler le rattachement ici.</p>
          {!sources.some(s => matches(s.name)) && <p>Aucun titre hors collection à afficher.</p>}
          {sources.filter(s => matches(s.name)).map(s =>
            <article key={s.id} className="space-y-3 rounded-2xl border bg-card p-4">
              <h3 className="font-bold wrap-anywhere">{s.name}</h3>
              {s.count > 0 && <>
                <Link className="text-sm underline" href={"/library/new?titre=" + encodeURIComponent(s.name)}>Ajouter une nouvelle boîte</Link>
                {boxes.length > 0 && <form action={changeList} className="space-y-3">
                  <input type="hidden" name="op" value="move" />
                  <input type="hidden" name="source" value={s.id} />
                  <input type="hidden" name="count" value={s.count} />
                  <input type="hidden" name="undo" value="no" />
                  <select name="target" aria-label="Boîte de destination" required defaultValue="" className="block h-12 w-full rounded-xl border bg-background px-2">
                    <option disabled value="">Choisir dans ma ludothèque</option>
                    {sorted.map(b => <option key={b.id} value={b.id}>{b.name} · {b.publisher || "Éditeur inconnu"} · {formatFullDate(b.createdAt)} · {b.id.slice(-5)}</option>)}
                  </select>
                  <label className="block text-sm"><input type="checkbox" required name="confirm" /> Je confirme cette édition</label>
                  <button className="min-h-11 rounded-xl bg-griotte px-4 font-bold text-griotte-foreground">Rattacher {s.count} partie{s.count > 1 ? "s" : ""}</button>
                </form>}
              </>}
              {s.linked.map(b => <form key={b.id} action={changeList} className="space-y-2 border-t pt-3">
                <input type="hidden" name="op" value="move" />
                <input type="hidden" name="source" value={s.id} />
                <input type="hidden" name="target" value={b.id} />
                <input type="hidden" name="undo" value="yes" />
                <input type="hidden" name="count" value={b.count} />
                <Link className="block underline" href={"/history?jeu=" + b.id}>{b.name} · {b.count} partie{b.count > 1 ? "s" : ""}</Link>
                <label className="block text-sm"><input type="checkbox" required name="confirm" /> Remettre ces parties hors collection</label>
                <button className="min-h-11 rounded-xl border px-3 text-sm">Annuler le rattachement</button>
              </form>)}
            </article>)}
          <h2 className="font-serif text-2xl">Derniers ajouts</h2>
          {boxes.filter(b => matches(b.name)).slice(0, 20).map(b => <Link key={b.id} className="flex flex-wrap justify-between gap-2 border-b pb-3" href={"/library/" + b.id}>
            <span>{b.name}</span><span className="text-sm text-muted-foreground">{formatFullDate(b.createdAt)}</span>
          </Link>)}
        </>}
      </div>
    </div>
  );
}
