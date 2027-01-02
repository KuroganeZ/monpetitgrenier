import { notFound } from "next/navigation";
import { SearchX, Library, BookOpen } from "lucide-react";
import { getWorkspaceGuestCatalogue } from "@/server/library-share";
import { LibraryFilters } from "@/components/game/library-filters";
import { LibraryHeading } from "@/components/library/library-heading";
import { LIBRARY_PAGE, LIBRARY_GRID, LIBRARY_GROUP, LIBRARY_GROUP_HEADING, LIBRARY_CATALOGUE } from "@/components/library/library-layout";
import { GameCover } from "@/components/library/game-cover";
import { LibraryTable } from "@/components/game/library-table";
import { LibraryFold, FoldAllButton, FoldBody, FoldToggle } from "@/components/library/library-fold";
import { RatingTierLabel } from "@/components/library/rating-tier-label";
import { EmptyState } from "@/components/shared/empty-state";
import { DEFAULT_LIBRARY_COLUMNS } from "@/lib/library-columns";
import { applyLibraryFilters, foldExtensionsUnderParents, libraryHref, parseGuestLibraryFilters, sortLibraryGames, toFilterFacets, withoutPanelFilters } from "@/lib/library-filters";
import { groupLibraryGames, reverseGroups } from "@/lib/library-groups";
import { cn } from "@/lib/utils";

export async function WorkspaceCatalogue({shareCode, searchParams}: {shareCode:string;searchParams:Record<string,string|string[]|undefined>}) {
  const games = await getWorkspaceGuestCatalogue(shareCode);
  if (!games) notFound();
  const base = `/l/${shareCode}`;
  const filters = parseGuestLibraryFilters(searchParams);
  const scope = filters.shelf === "extensions" ? games.filter(g=>g.parentGame!==null) : games;
  const filtered = applyLibraryFilters(scope, filters);
  const visible = filters.shelf === "extensions" ? filtered : foldExtensionsUnderParents(filtered);
  const groups = groupLibraryGames(sortLibraryGames(visible,filters.sort,new Map()),filters.sort,new Map());
  const shown = (filters.reverse ? reverseGroups(groups) : groups).map(group=>({ ...group, label: filters.sort === "note" ? group.label.replace(/^Mes /, "").replace(/^Pas pour moi$/, "Pas pour l’hôte").replace(/^./, c=>c.toLocaleUpperCase("fr")) : group.label }));
  const facetGames = applyLibraryFilters(games,withoutPanelFilters(filters));
  const allFacets = toFilterFacets(facetGames);
  const extFacets = toFilterFacets(facetGames.filter(g=>g.parentGame!==null));
  // Only catalog and extension shelf are exposed; the others are not available
  // to the guest UI and no corresponding private data was fetched.
  const facets = {collection:allFacets,extensions:extFacets,bientot:[],"bientot-jouer":[],"bientot-apprendre":[],disponibles:[],decouverte:[],ressortir:[],prets:[]};
  const tags = [...new Map(games.flatMap(g=>g.types).map(t=>[t.id,t])).values()].sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  const detailHref = (id:string)=>`${base}/jeux/${encodeURIComponent(id)}`;
  const href = (f:typeof filters) => base + libraryHref(f).slice(1);
  const total = filters.shelf === "extensions" ? scope.length : games.length;
  return <div data-library-page className={LIBRARY_PAGE}>
    <LibraryHeading guest/>
    <LibraryFilters guest initial={filters} availableTypes={tags} facets={facets} incompleteCount={0}
      statusLabel={`${filtered.length} sur ${total} jeu${total!==1?"x":""}`}/>
    {shown.length===0 ? <EmptyState icon={games.length?SearchX:Library} title={games.length?"Aucun jeu ne correspond":"La ludothèque est vide"} description="Essaie d’autres critères ou reviens à toute la collection." action={<a href={base} className="font-semibold underline">Tout afficher</a>}/> :
      <div className={LIBRARY_CATALOGUE}><section data-library-catalogue aria-label="La collection" className="min-w-0 space-y-3">
        <LibraryFold persist={false} sort={filters.sort} groups={shown.map(g=>({key:g.key,gameIds:g.games.map(game=>game.id)}))}>
          <div className="flex items-center gap-2"><h2 className="font-heading text-xl font-extrabold">{filters.shelf==="extensions"?"Extensions":"Collection"}</h2><FoldAllButton/></div>
          {filters.view==="table" ? <LibraryTable guest groups={shown} columns={DEFAULT_LIBRARY_COLUMNS} playStats={new Map()} sort={filters.sort} reverse={filters.reverse} detailHref={detailHref} sortHref={sort=>href({...filters,sort,reverse:sort===filters.sort?!filters.reverse:false})}/> :
            <div className="space-y-5">{shown.map(group=><section key={group.key} aria-label={group.label} data-fold-section className={LIBRARY_GROUP}>
              <h3 data-tier={group.tier} className={cn(LIBRARY_GROUP_HEADING,filters.sort==="note"?"rating-band rounded-2xl":"-mx-4 bg-ground/95")}>
                <FoldToggle groupKey={group.key} className="flex min-h-10 w-full items-baseline gap-2 px-4 py-1.5">
                  {filters.sort==="note"?<RatingTierLabel tier={group.tier} label={group.label}/>:group.label}
                  <span className="font-sans text-xs font-normal text-muted-foreground tabular-nums">{group.games.length}</span>
                </FoldToggle>
              </h3>
              <FoldBody groupKey={group.key}><div className={LIBRARY_GRID}>{group.games.map(game=><GameCover key={game.id} game={game} href={detailHref(game.id)} catalogue flight={false} ratingLabel="Note de l’hôte" playCount={0} neverPlayed={false} className="h-full"/>)}</div></FoldBody>
            </section>)}</div>}
        </LibraryFold>
      </section><aside aria-label="Contexte du catalogue" className="hidden min-w-0 space-y-3 lg:block">
        <section className="min-w-0 rounded-xl border bg-card p-4">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold"><BookOpen className="size-5 text-primary" aria-hidden/>Griotte</h2>
          <p className="mt-1 text-sm text-muted-foreground">Découvre un jeu ou retrouve sa règle dans les guides accessibles.</p>
          <a href={base+"/griotte"} className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline underline-offset-4">Ouvrir Griotte →</a>
        </section>
      </aside></div>}
  </div>;
}
