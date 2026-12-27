"use client";

import { useState, useRef, useEffect } from "react";
import { MoreHorizontal, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/ui/link-button";
import { IconButton } from "@/components/ui/icon-button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Menu, MenuTrigger, MenuContent, MenuItem } from "@/components/ui/menu";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { InputField } from "@/components/ui/input-field";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsPanel } from "@/components/ui/tabs";
import { Notice } from "@/components/ui/notice";
import { ContentState, type ContentStatus } from "@/components/ui/content-state";
import { EmptyState } from "@/components/shared/empty-state";
import { RatingStepper } from "@/components/game/rating-stepper";

const RESULTS = [
  { title: "Root", duration: 90 },
  { title: "Eternal Decks", duration: 60 },
  { title: "Eclipse : Second Dawn for the Galaxy", duration: 150 },
];

export function ComponentRecipe() {
  const [feedback, setFeedback] = useState("Prêt pour une interaction.");
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const [rating, setRating] = useState<number | null>(8.5);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<string>("titre");
  const [state, setState] = useState<ContentStatus>("ready");
  const [score, setScore] = useState("");
  const [error, setError] = useState("");
  const [scoreFeedback, setScoreFeedback] = useState("");
  const [filter, setFilter] = useState(false);
  const [draftFilter, setDraftFilter] = useState(false);
  const [applied, setApplied] = useState(false);
  const [play, setPlay] = useState(true);
  const [learn, setLearn] = useState(false);
  const visible = RESULTS.filter(({ title }) => title.toLocaleLowerCase("fr").includes(query.toLocaleLowerCase("fr")))
    .sort((a, b) => sort === "duree" ? a.duration - b.duration : a.title.localeCompare(b.title, "fr"));

  function simulateLoading() {
    setLoading(true);
    setFeedback("Chargement…");
    timer.current = setTimeout(() => {
      timer.current = null;
      setLoading(false);
      setFeedback("Partie préparée (simulation).");
    }, 700);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 py-4">
      <header className="space-y-2">
        <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Club 57 · R08 · Recette isolée</p>
        <h1 className="font-heading text-4xl font-black text-balance">Catalogue de composants MPG</h1>
        <p className="text-muted-foreground">Les composants du produit, sur des données fictives. Aucun bouton de cette page n’enregistre de donnée.</p>
      </header>
      <section aria-labelledby="actions-title" className="space-y-4 rounded-xl border bg-card p-4">
        <h2 id="actions-title" className="font-heading text-2xl font-bold">Actions</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button type="button" variant="primary" onClick={() => setFeedback("Action principale (simulation).")}>Préparer la partie</Button>
          <Button type="button" variant="outline" onClick={() => setFeedback("Action secondaire (simulation).")}>Trouver une règle</Button>
          <Button type="button" variant="quiet" onClick={() => setFeedback("Modification (simulation).")}>Modifier</Button>
          <Button type="button" disabled>Indisponible</Button>
          <Button type="button" loading={loading} onClick={simulateLoading}>Tester le chargement</Button>
          <LinkButton href="#choix">Voir les choix</LinkButton>
        </div>
        <Notice title="Retour de l’action" tone="success" live>{feedback}</Notice>
        <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-2">
          <Dialog>
            <DialogTrigger render={<Button type="button" variant="danger" />}>Supprimer l’exemple</DialogTrigger>
            <DialogContent>
              <DialogHeader className="pr-10">
                <DialogTitle>Supprimer cet exemple ?</DialogTitle>
                <DialogDescription>Seule la simulation est concernée.</DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap justify-end gap-2">
                <DialogClose render={<Button type="button" variant="outline" />}>Annuler</DialogClose>
                <DialogClose render={<Button type="button" variant="danger" />} onClick={() => setFeedback("Exemple supprimé (simulation).")}>Confirmer</DialogClose>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </section>
      <section aria-labelledby="menus-title" className="space-y-3 rounded-xl border bg-card p-4">
        <h2 id="menus-title" className="font-heading text-2xl font-bold">Menus et panneaux</h2>
        <div className="flex min-w-0 items-center justify-between gap-3 rounded-lg border p-3">
          <div className="min-w-0">
            <p className="font-semibold break-words">Eclipse : Second Dawn for the Galaxy</p>
            <p className="text-sm text-muted-foreground">2–6 joueurs</p>
          </div>
          <Menu>
            <MenuTrigger render={<IconButton aria-label="Actions sur Eclipse" />}><MoreHorizontal aria-hidden /></MenuTrigger>
            <MenuContent>
              <MenuItem onClick={() => setFeedback("Modifier le jeu (simulation).")}>Modifier le jeu</MenuItem>
              <MenuItem onClick={() => setFeedback("Ouvrir les règles (simulation).")}>Ouvrir les règles</MenuItem>
              <MenuItem disabled>Indisponible</MenuItem>
            </MenuContent>
          </Menu>
        </div>
        <Sheet open={filter} onOpenChange={(open) => {
          if (open) setDraftFilter(applied);
          setFilter(open);
        }}>
          <SheetTrigger render={<Button type="button" variant="outline" />}>Ouvrir les filtres</SheetTrigger>
          <SheetContent showCloseButton={false}>
            <div className="space-y-1 px-4 pt-4">
              <SheetTitle>Filtres</SheetTitle>
              <SheetDescription>Annuler ne modifie pas les filtres appliqués.</SheetDescription>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <label className="flex min-h-11 items-center gap-3 rounded-lg border p-2">
                <input type="checkbox" className="size-5 accent-primary" checked={draftFilter} onChange={(event) => setDraftFilter(event.target.checked)} />
                Jeux à apprendre
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4">
              <Button type="button" variant="quiet" onClick={() => setDraftFilter(false)}>Réinitialiser</Button>
              <SheetClose render={<Button type="button" variant="outline" />}>Annuler</SheetClose>
              <SheetClose render={<Button type="button" />} onClick={() => setApplied(draftFilter)}>Appliquer</SheetClose>
            </div>
          </SheetContent>
        </Sheet>
        <p role="status" className="text-sm text-muted-foreground">{applied ? "Filtre « À apprendre » actif." : "Aucun filtre actif."}</p>
      </section>
      <section aria-labelledby="recherche-title" className="space-y-3 rounded-xl border bg-card p-4">
        <h2 id="recherche-title" className="font-heading text-2xl font-bold">Champs et recherche</h2>
        <SearchInput aria-label="Rechercher un jeu fictif" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un jeu…" />
        <p role="status" className="text-sm">{visible.length} résultat(s)</p>
        <ul className="min-h-24 space-y-1 text-sm">
          {visible.map(({ title, duration }) => <li key={title} className="break-words">{title} · {duration} min</li>)}
          {!visible.length && <li>Aucun jeu trouvé.</li>}
        </ul>
        <div className="flex flex-col gap-1">
          <span id="sort-label" className="text-sm font-semibold">Trier les exemples</span>
          <Select items={{ titre: "Titre", duree: "Durée" }} value={sort} onValueChange={(value) => { if (value) setSort(value); }}>
            <SelectTrigger aria-labelledby="sort-label"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="titre">Titre</SelectItem>
              <SelectItem value="duree">Durée</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <form className="space-y-2" noValidate onSubmit={(event) => {
          event.preventDefault();
          if (!score.trim() || !Number.isInteger(Number(score))) {
            setError("Saisis un nombre entier.");
            setScoreFeedback("");
          } else {
            setError("");
            setScoreFeedback("Score valide (simulation).");
          }
        }}>
          <InputField label="Points (exemple)" type="number" step={1} required value={score} error={error} onChange={(event) => { setScore(event.target.value); setError(""); setScoreFeedback(""); }} />
          <Button type="submit">Valider la saisie</Button>
          <p role="status" className="min-h-5 text-sm text-success">{scoreFeedback}</p>
        </form>
      </section>
      <section id="choix" aria-labelledby="choix-title" className="space-y-4 rounded-xl border bg-card p-4">
        <h2 id="choix-title" className="font-heading text-2xl font-bold">Choix, badges et note</h2>
        <div className="flex flex-wrap gap-2">
          <Badge variant="owned">Possédé</Badge>
          <Badge variant="success">Prêt</Badge>
          <Badge variant="outline">À apprendre</Badge>
        </div>
        <p className="text-sm text-muted-foreground">Ma note personnelle (BGG est indépendant).</p>
        <RatingStepper value={rating} onChange={setRating} />
        <p className="text-sm">BGG : 8,1 / 10 (exemple)</p>
        <fieldset className="space-y-2">
          <legend className="font-semibold">À explorer bientôt</legend>
          <label className="flex min-h-11 items-center gap-3 rounded-lg border p-2">
            <input type="checkbox" className="size-5 accent-primary" checked={play} onChange={(event) => setPlay(event.target.checked)} /> Jouer
          </label>
          <label className="flex min-h-11 items-center gap-3 rounded-lg border p-2">
            <input type="checkbox" className="size-5 accent-primary" checked={learn} onChange={(event) => setLearn(event.target.checked)} /> Apprendre
          </label>
        </fieldset>
        <Tabs defaultValue="jeu">
          <TabsList aria-label="Fiche du jeu" activateOnFocus>
            <TabsTrigger value="jeu">Le jeu</TabsTrigger>
            <TabsTrigger value="regles">Règles</TabsTrigger>
            <TabsTrigger value="parties">Parties</TabsTrigger>
          </TabsList>
          <TabsPanel value="jeu">Résumé du jeu, données pratiques, note personnelle.</TabsPanel>
          <TabsPanel value="regles">Règles du jeu et aide de Griotte.</TabsPanel>
          <TabsPanel value="parties">Journal des parties enregistrées.</TabsPanel>
        </Tabs>
      </section>
      <section aria-labelledby="states-title" className="space-y-3 rounded-xl border bg-card p-4">
        <h2 id="states-title" className="font-heading text-2xl font-bold">États de contenu</h2>
        <div role="group" aria-label="État du contenu" className="flex flex-wrap gap-2">
          {([["loading","Chargement"], ["empty","Vide"], ["error","Erreur"], ["ready","Prêt"]] as const).map(([key, label]) => (
            <Button key={key} type="button" variant="outline" aria-pressed={state === key} className="aria-pressed:border-primary aria-pressed:bg-accent" onClick={() => setState(key)}>{label}</Button>
          ))}
        </div>
        <ContentState state={state} className="min-h-64"
          empty={<EmptyState icon={Search} title="Aucun résultat" description="Change les filtres pour retrouver un jeu." className="border-0 p-2" />}
          retry={<Button type="button" variant="outline" onClick={() => setState("ready")}>Réessayer</Button>}>
          <div className="space-y-2">
            <p className="font-semibold">Root</p>
            <p className="text-sm">2–4 joueurs · 60–90 min</p>
            <Badge variant="owned">Possédé</Badge>
          </div>
        </ContentState>
      </section>
      <p className="text-sm text-muted-foreground">Pas de migration de données. Le thème jour/nuit/auto est celui de l’instance de recette.</p>
    </div>
  );
}
