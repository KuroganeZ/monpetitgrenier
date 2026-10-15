// L'ancienne page « Les oubliés ».
//
// Les jeux qui dorment ont désormais leur étagère « À ressortir » sur la
// ludothèque, et toute la collection se trie « Les oubliés d'abord ».
// Cette adresse ouvre ce tri, pour qu'un favori ne casse pas.

import { redirect } from "next/navigation";

export default function OubliesRedirect() {
  redirect("/?sort=dormance");
}
