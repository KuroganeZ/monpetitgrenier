// Guide des règles (propriétaire) : les fiches d'un thème.

import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadOwnerGuide } from "../../load-guide";

type Props = { params: Promise<{ id: string; catId: string }> };

export default async function OwnerGuideThemePage({ params }: Props) {
  const { id, catId } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={{ kind: "theme", catId }} />;
}
