// Édition de l'aide de jeu d'un jeu (owner), et gestion de ses livrets PDF.
//
// L'aide de jeu est masquée (lib/features) : la page ne montre alors que
// les livrets, sous le titre « Livrets de règles ». Le bot et l'onglet
// Règles y renvoient pour ajouter un livret.

import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getGameById } from "@/server/games";
import { getPlayerAid } from "@/server/player-aid";
import { PlayerAidEditor } from "@/components/player-aid/player-aid-editor";
import { RulebookManager } from "@/components/player-aid/rulebook-manager";
import { listRulebooks } from "@/server/rulebooks";
import { listGameVideos } from "@/server/game-videos";
import { isRulesBotConfigured } from "@/server/rules-bot";
import { pickBotVideo } from "@/lib/rules-bot";
import { PLAYER_AID_ENABLED } from "@/lib/features";
import {
  deleteRulebookAction,
  draftPlayerAidAction,
  savePlayerAidAction,
} from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerGameName } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerGameName(id);
  return { title: pageTitle("Aide de jeu", name) };
}

type Props = { params: Promise<{ id: string }> };

export default async function EditPlayerAidPage({ params }: Props) {
  const { id } = await params;
  const game = await getGameById(id);
  if (!game) notFound();

  const result = await getPlayerAid(game.id);
  const aid = result?.aid ?? null;
  const [rulebooks, videos] = await Promise.all([
    listRulebooks(game.id),
    listGameVideos(game.id),
  ]);
  // Ce que le bot peut lire pour rédiger un brouillon : les livrets, sinon
  // la vidéo de règles. null = pas de bot, ou rien à lui faire lire.
  const draftSource = !isRulesBotConfigured()
    ? null
    : rulebooks.length > 0
      ? "livret"
      : pickBotVideo(videos)
        ? "video"
        : null;

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <Link
        href={`/library/${id}?onglet=regles`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la fiche
      </Link>

      {PLAYER_AID_ENABLED ? (
        <PlayerAidEditor
          gameId={game.id}
          gameName={game.name}
          aid={aid}
          action={savePlayerAidAction}
          hasRulebook={rulebooks.length > 0}
          draftSource={draftSource}
          draftAction={draftPlayerAidAction}
        />
      ) : (
        <h1 className="text-xl font-semibold tracking-tight">
          Livrets de règles — {game.name}
        </h1>
      )}

      <RulebookManager
        gameId={game.id}
        rulebooks={rulebooks}
        deleteAction={deleteRulebookAction}
        canDraft={PLAYER_AID_ENABLED && isRulesBotConfigured()}
      />
    </div>
  );
}
