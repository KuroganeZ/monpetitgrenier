// L'ancienne page « Ce soir ? ».
//
// « Ce soir ? » est devenu un mode de la ludothèque (/?soir=1…). Cette
// adresse y renvoie en traduisant une éventuelle recherche déjà faite
// (?players=4&time=60&mood=leger&envie=…), pour qu'un favori ne casse
// pas. Sans recherche, le panneau des questions s'ouvre d'emblée.

import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Ancien nom de paramètre → nouveau. */
const RENAMED: Record<string, string> = {
  players: "joueurs",
  time: "temps",
  mood: "humeur",
  envie: "envie",
};

export default async function TonightRedirect({ searchParams }: Props) {
  const sp = await searchParams;
  const qs = new URLSearchParams({ soir: "1" });
  for (const [from, to] of Object.entries(RENAMED)) {
    const value = sp[from];
    const v = Array.isArray(value) ? value[0] : value;
    if (v) qs.set(to, v);
  }
  redirect(`/?${qs.toString()}`);
}
