// Guide des règles (propriétaire) : page « lexique ».

import { GuideRoute } from "@/components/rules-guide/guide-route";
import { loadOwnerGuide } from "../load-guide";

type Props = { params: Promise<{ id: string }> };

export default async function OwnerGuideLexiquePage({ params }: Props) {
  const { id } = await params;
  const loaded = await loadOwnerGuide(id);
  if ("missing" in loaded) return loaded.missing;
  return <GuideRoute frame={loaded.frame} view={{ kind: "lexique" }} />;
}
