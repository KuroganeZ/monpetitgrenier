// Mes listes — ce qui n'est pas (ou pas seulement) sur l'étagère : les
// envies, les jeux prêtés, les extensions et les jeux partis.
//
// « Possédés » n'a pas d'onglet : c'est la ludothèque, filtrée sur
// Collection. Un onglet de plus n'y ajouterait rien.
//
// Onglets = liens (?liste=…), comme sur la fiche jeu : chaque liste a son
// adresse, et la page marche sans JavaScript. <nav> + aria-current plutôt
// que role="tablist" : l'URL change, c'est de la navigation.

import Link from "next/link";
import { cn } from "@/lib/utils";
import { WishList } from "@/components/lists/wish-list";
import { ExtensionGroups } from "@/components/lists/extension-groups";
import { LoanList } from "@/components/lists/loan-list";
import { PartedList } from "@/components/lists/parted-list";
import { LIST_KEYS, LIST_LABELS, listHref, parseListParam } from "@/lib/lists";
import {
  listExtensionGroups,
  listPartedGames,
  listWishes,
} from "@/server/lists";
import { listActiveLoans } from "@/server/loans";
import {
  bringGameBackAction,
  returnLoanAction,
  toggleWishlistAction,
} from "@/app/(owner)/library/[id]/actions";
import { setWishSettingsAction } from "./actions";

export const metadata = {
  title: "Mes listes — Mon Petit Grenier",
};

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function ListsPage({ searchParams }: Props) {
  const active = parseListParam((await searchParams).liste);
  // Toutes les listes à chaque fois : leurs compteurs s'affichent sur les
  // onglets. Des requêtes légères, en parallèle.
  const [wishes, loans, groups, parted] = await Promise.all([
    listWishes(),
    listActiveLoans(),
    listExtensionGroups(),
    listPartedGames(),
  ]);
  const counts = {
    envies: wishes.length,
    prets: loans.length,
    extensions: groups.reduce((n, g) => n + g.extensions.length, 0),
    partis: parted.length,
  };

  return (
    <div className="flex flex-col gap-5 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="text-title">Mes listes</h1>
        <p className="text-sm text-muted-foreground">
          Les jeux qui te font envie, ceux que tu as prêtés, les extensions
          de ceux que tu as, et ceux qui sont partis.
        </p>
      </header>

      <nav aria-label="Listes" className="rounded-xl border bg-card p-1">
        <ul className="flex gap-1">
          {LIST_KEYS.map((key) => {
            const isActive = key === active;
            return (
              <li key={key} className="min-w-0 flex-1">
                <Link
                  href={listHref(key)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    // 44 px : seuil de confort tactile. Sous 360 px, les
                    // quatre compteurs passent sous leur libellé, ensemble.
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

      {active === "envies" ? (
        <WishList
          wishes={wishes}
          toggleAction={toggleWishlistAction}
          settingsAction={setWishSettingsAction}
        />
      ) : active === "prets" ? (
        <LoanList loans={loans} returnAction={returnLoanAction} />
      ) : active === "partis" ? (
        <PartedList games={parted} bringBackAction={bringGameBackAction} />
      ) : (
        <ExtensionGroups groups={groups} />
      )}
    </div>
  );
}
