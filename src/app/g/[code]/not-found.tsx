// Filet de sécurité du lien invité d'un guide (fiche ou thème introuvable…).
// Les liens inconnus ou coupés passent par loadGuestGuide, rendu serveur.

import { GuestGuideUnavailable } from "@/components/rules-guide/guest-guide-unavailable";

export default function GuestGuideNotFound() {
  return <GuestGuideUnavailable />;
}
