// Server Actions pour la fiche d'un jeu en wishlist.
//
// Pas de logique propre : on ré-exporte les actions de library/[id]/actions
// pour rester DRY. Les actions sont identiques quel que soit l'angle
// d'attaque (collection ou wishlist) — elles invalident déjà les deux
// listes et les deux URLs canoniques.

export {
  deleteGameAction,
  deletePlayAction,
  linkExtensionAction,
  logPlayAction,
  toggleWishlistAction,
  unlinkExtensionAction,
} from "../../library/[id]/actions";
