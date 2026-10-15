// L'ancienne adresse de la bibliothèque.
//
// La ludothèque est devenue l'accueil de l'app (/). Cette page renvoie
// vers elle en gardant les filtres (?status=wishlist, ?q=…), pour qu'aucun
// favori ni aucun lien déjà partagé ne casse. Les fiches de jeu, elles,
// restent sous /library/[id].

import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LibraryRedirect({ searchParams }: Props) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (typeof value === "string") qs.set(key, value);
    else if (Array.isArray(value)) for (const v of value) qs.append(key, v);
  }
  const query = qs.toString();
  redirect(query ? `/?${query}` : "/");
}
