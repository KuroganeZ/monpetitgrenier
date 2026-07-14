// La wishlist est devenue un segment de /library (?status=wishlist) — une
// seule vue de jeux, une seule logique de filtres. Cette route redirige
// pour ne casser aucun lien/favori existant. /wishlist/[id] (fiche) reste.

import { redirect } from "next/navigation";

export default function WishlistPage() {
  redirect("/library?status=wishlist");
}
