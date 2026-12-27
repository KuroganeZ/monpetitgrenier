// Deux modes de la ludothèque sont des usages historiques distincts.
// Ne retenir que ces valeurs fermées : ni texte recherché, ni autres filtres.
export type LibraryUsage = "ce-soir" | "oublies";

export function libraryUsageOf(path: string, search: Pick<URLSearchParams, "get">): LibraryUsage | null {
  if (path !== "/" && path !== "/library") return null;
  if (search.get("soir") === "1") return "ce-soir";
  if (search.get("sort") === "dormance" || search.get("rayon") === "ressortir") return "oublies";
  return null;
}
