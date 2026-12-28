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
import { formatFullDate } from "@/lib/format-date";
import { loanAge } from "@/lib/loans";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { JournalHeading } from "@/components/journal/journal-chrome";
import { buttonVariants } from "@/components/ui/button";
import { ListFilters } from "@/components/lists/list-filters";
import { BoxThumb } from "@/components/lists/box-thumb";
import { ChevronRight, Plus, Star, Archive, MapPin, CalendarClock } from "lucide-react";
import { ExtensionGroups } from "@/components/lists/extension-groups";
import { LoanList } from "@/components/lists/loan-list";
import { PartedList } from "@/components/lists/parted-list";
import { LIST_KEYS, LIST_LABELS, listHref, matchesListText, parseListParam } from "@/lib/lists";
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
  const { liste, q, etat, retard } = await searchParams;
  const active = parseListParam(liste);
  const query = typeof q === "string" ? q : "";
  const overdue = active === "prets" && retard === "1";
  const matches = (name: string) => matchesListText(name, query);
  // Toutes les listes à chaque fois : leurs compteurs s'affichent sur les
  // onglets. Des requêtes légères, en parallèle.
  const [loans, groups, parted, wanted, boxes, sources] = await Promise.all([
    listActiveLoans(),
    listExtensionGroups(),
    listPartedGames(),
    active === "envies" ? wishes(session.user.id) : Promise.resolve([]),
    ownedBoxes(),
    active === "achats" ? journalLinks() : Promise.resolve([]),
  ]);
  const now = new Date();
  const older = loans.filter(l => loanAge(l.lentAt, now).overdue).length;
  const displayedLoans = loans.filter(l => (!overdue || loanAge(l.lentAt, now).overdue) && matches(l.game.name + " " + l.player.name));
  const displayedGroups = groups.filter(g => matches(g.name + " " + g.extensions.map(e => e.name).join(" ")));
  const filteredParted = parted.filter(g => matches(g.name));
  const sorted = [...boxes].sort((a,b) => a.name.localeCompare(b.name, "fr"));
  const counts = {
    envies: wanted.length,
    achats: boxes.length,
    prets: loans.length,
    extensions: groups.reduce((n, g) => n + g.extensions.length, 0),
    partis: parted.length,
  };

  return (
    <div className="min-w-0 space-y-5 py-4 lg:py-6">
      <JournalHeading title="Mes listes" description={`${boxes.length} jeux de base · ${loans.length} prêts en cours. Retrouve les boîtes à organiser.`}
        actions={<Link href="/library/new" className={buttonVariants()}><Plus aria-hidden /> Ajouter un jeu</Link>} />
      <nav aria-label="Listes" className="rounded-xl border border-field bg-card p-1">
        <ul className="flex flex-wrap gap-1">
          {LIST_KEYS.filter(key => key !== "envies").map((key) => {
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
                      ? "bg-accent text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground active:bg-muted",
                  )}
                >
                  {LIST_LABELS[key]}
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums",
                      isActive
                        ? "bg-card text-primary"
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

      {etat && <p role="status" className="rounded-lg border bg-card p-3">{etat === "ok" ? "Liste mise à jour." : "Modification impossible. Vérifie les informations et réessaie."}</p>}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.9fr)_minmax(15rem,.9fr)]">
       <section aria-label={active === "envies" ? "Anciennes envies" : LIST_LABELS[active]} className="min-w-0 space-y-4 rounded-xl border bg-card p-3 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-heading text-xl font-extrabold">{active === "envies" ? "Anciennes envies" : LIST_LABELS[active]}</h2>
          {active === "prets" && <p className="text-sm font-semibold text-muted-foreground">{older} prêt{older !== 1 ? "s" : ""} de plus de 30 jours</p>}
        </div>
        <ListFilters key={active} active={active} query={query} overdue={overdue} />
        {active === "prets" && ((query || overdue) && !displayedLoans.length ? <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">Aucun prêt pour cette sélection.</p> :
          <LoanList loans={displayedLoans} returnAction={returnLoanAction} />)}
        {active === "partis" && <>
          <p className="text-sm text-muted-foreground">Les jeux vendus ou donnés restent dans ton journal. Une boîte de retour peut retrouver sa place dans la ludothèque.</p>
          {query && !filteredParted.length ? <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">Aucun jeu trouvé.</p> :
            <PartedList games={filteredParted} bringBackAction={bringGameBackAction} />}
        </>}
        {active === "extensions" && (query && !displayedGroups.length ? <p role="status" className="rounded-lg border bg-secondary p-4 text-sm">Aucune extension trouvée.</p> : <ExtensionGroups groups={displayedGroups} />)}
        {active === "envies" && <>
          <p className="rounded-lg border bg-secondary p-3 text-sm">Archive privée en lecture seule. Les nouvelles envies se gèrent dans Notion.</p>
          {wanted.some(w => matches(w.title)) ? <ul className="divide-y rounded-lg border px-3">{wanted.filter(w => matches(w.title)).map(w => <li key={w.id} className="py-3 wrap-anywhere">{w.title}</li>)}</ul> : <p className="text-sm text-muted-foreground">Aucun titre à afficher.</p>}
        </>}
        {active === "achats" && <>
          <h3 className="font-heading text-lg font-bold">Joués hors collection</h3>
          <p className="text-sm text-muted-foreground">Choisis la boîte qui correspond à ton édition. Les parties gardent dates, scores et souvenirs. Tu peux annuler le rattachement ici.</p>
          {!sources.some(s => matches(s.name)) && <p>Aucun titre hors collection à afficher.</p>}
          {sources.filter(s => matches(s.name)).map(s =>
            <article key={s.id} className="min-w-0 space-y-3 rounded-lg border bg-background p-3 sm:p-4">
              <h3 className="font-bold wrap-anywhere">{s.name}</h3>
              {s.count > 0 && <>
                <Link className="text-sm underline" href={"/library/new?titre=" + encodeURIComponent(s.name)}>Ajouter une nouvelle boîte</Link>
                {boxes.length > 0 && <form action={changeList} className="space-y-3">
                  <input type="hidden" name="op" value="move" />
                  <input type="hidden" name="source" value={s.id} />
                  <input type="hidden" name="count" value={s.count} />
                  <input type="hidden" name="undo" value="no" />
                  <select name="target" aria-label="Boîte de destination" required defaultValue="" className="block min-h-12 w-full min-w-0 rounded-lg border border-field bg-card px-2">
                    <option disabled value="">Choisir dans ma ludothèque</option>
                    {sorted.map(b => <option key={b.id} value={b.id}>{b.name} · {b.publisher || "Éditeur inconnu"} · {formatFullDate(b.createdAt)} · {b.id.slice(-5)}</option>)}
                  </select>
                  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" required name="confirm" className="size-5 shrink-0 accent-primary" /> Je confirme cette édition</label>
                  <button className={buttonVariants()}>Rattacher {s.count} partie{s.count > 1 ? "s" : ""}</button>
                </form>}
              </>}
              {s.linked.map(b => <form key={b.id} action={changeList} className="space-y-2 border-t pt-3">
                <input type="hidden" name="op" value="move" />
                <input type="hidden" name="source" value={s.id} />
                <input type="hidden" name="target" value={b.id} />
                <input type="hidden" name="undo" value="yes" />
                <input type="hidden" name="count" value={b.count} />
                <Link className="block underline" href={"/history?jeu=" + b.id}>{b.name} · {b.count} partie{b.count > 1 ? "s" : ""}</Link>
                <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" required name="confirm" className="size-5 shrink-0 accent-primary" /> Remettre ces parties hors collection</label>
                <button className={buttonVariants({ variant: "outline" })}>Annuler le rattachement</button>
              </form>)}
            </article>)}
          <h3 className="font-heading text-lg font-bold">Derniers ajouts</h3>
          {!boxes.some(b => matches(b.name)) && <p className="text-sm text-muted-foreground">Aucune boîte à afficher.</p>}
          <ul className="divide-y">{boxes.filter(b => matches(b.name)).slice(0, 20).map(b => <li key={b.id}>
            <Link className="grid min-h-14 grid-cols-[2.5rem_minmax(0,1fr)_1rem] items-center gap-3 rounded-md py-2 hover:bg-muted" href={"/library/" + b.id}>
              <BoxThumb game={b} px={40} /><span className="min-w-0"><span className="block font-semibold wrap-anywhere">{b.name}</span><span className="block text-xs text-muted-foreground">Ajouté le {formatFullDate(b.createdAt)}</span></span><ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </Link></li>)}
          </ul>
        </>}
       </section>
       <aside aria-label="Organiser ma collection" className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
         <h2 className="font-heading text-xl font-extrabold">Organiser</h2>
         <ul className="divide-y">
           {([
             ["/tri", "Noter mes jeux", Star],
             ["/?sort=rangement&view=grid&status=owned", "Où sont mes jeux ?", MapPin],
             ["/oublies", "Jeux oubliés", CalendarClock],
             ["/listes?liste=envies", "Anciennes envies · archive", Archive],
           ] as const).map(([href, label, Icon]) => <li key={href}><Link href={href} className="flex min-h-11 items-center gap-2 rounded-md py-2 text-sm font-semibold hover:bg-muted"><Icon className="size-4 shrink-0 text-primary" aria-hidden /><span className="min-w-0 flex-1 wrap-anywhere">{label}</span><ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden /></Link></li>)}
         </ul>
         <p className="text-xs leading-relaxed text-muted-foreground">Les nouvelles envies restent dans Notion. L’archive est privée et en lecture seule.</p>
       </aside>
      </div>
    </div>
  );
}
