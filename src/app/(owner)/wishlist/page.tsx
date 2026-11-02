// La wishlist est devenue un segment de la ludothèque (/?status=wishlist) —
// seule vue de jeux, une seule logique de filtres. Cette route redirige
// pour ne casser aucun lien/favori existant. /wishlist/[id] (fiche) reste.

import { redirect } from "next/navigation";

export default function WishlistPage() {
  redirect("/?status=wishlist");
}
