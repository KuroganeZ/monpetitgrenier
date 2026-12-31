// Server Actions de la saisie « c'est déjà fini ».

"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { getGameById, setGameScoreDirection } from "@/server/games";
import { createPlayWithScores, findOrCreatePlayer } from "@/server/players";
import {
  finishedPlaySchema,
  normalizeScoreLine,
} from "@/lib/validation/play";
import { normalizePlayerName } from "@/lib/player-name";
import { logger } from "@/lib/logger";
import {finishBoundParty,finishLiveDraft,LiveDraftAlreadyClosed} from "@/server/griotte-party";
import type {Prisma} from "@prisma/client";

type Result =
  | { ok: true; playId: string }
  | { ok: false; error: string };

/**
 * Enregistre une partie terminée avec ses scores.
 *
 * Les joueurs sont donnés par prénom, pas par identifiant : le formulaire
 * propose ceux de la dernière fois mais laisse taper n'importe qui, et
 * demander à l'utilisateur de gérer un carnet AVANT de pouvoir noter une
 * partie serait exactement la friction qu'on cherche à supprimer. Le
 * rattachement au carnet se fait ici, silencieusement.
 */
export async function logFinishedPlayAction(
  gameId: string,
  input: unknown,
): Promise<Result> {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, error: "Non authentifié" };
  }

  const parsed = finishedPlaySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Valeurs invalides",
    };
  }

  const outsideTitle = parsed.data.outsideTitle;
  if (outsideTitle && gameId) return { ok: false, error: "Choisis un seul jeu." };
  const game = outsideTitle ? null : await getGameById(gameId);
  if (!outsideTitle && !game) return { ok: false, error: "Jeu introuvable." };
  const draftId=parsed.data.liveDraftId??parsed.data.griottePartyId;
  if(parsed.data.liveDraftId&&parsed.data.griottePartyId&&parsed.data.liveDraftId!==parsed.data.griottePartyId)return {ok:false,error:"Identité de partie incohérente. Recharge la page."};
  if(!draftId&&parsed.data.durationSeconds!==undefined)return {ok:false,error:"Cette partie en cours utilise une ancienne version. Recharge et reprends-la avant d’enregistrer."};
  if(draftId&&(!game||outsideTitle))return {ok:false,error:"Une partie liée doit conserver son jeu."};

  const lines = parsed.data.lines.map(normalizeScoreLine);

  // Deux fois le même prénom dans la même partie : le carnet les
  // fusionnerait en un seul joueur, et la contrainte (playId, playerId)
  // ferait échouer l'insertion avec un message illisible. On le dit avant.
  const keys = lines.map((l) => normalizePlayerName(l.name));
  const doublon = keys.find((k, i) => keys.indexOf(k) !== i);
  if (doublon) {
    return {
      ok: false,
      error: "Deux joueurs portent le même prénom dans cette partie.",
    };
  }

  try {
    const makePlay=async(client?:Prisma.TransactionClient)=>{
      // For a linked party, these operations participate in the same transaction
      // as registry closure; normal historical entry keeps its existing path.
      if(game&&parsed.data.scoreDirection!==game.scoreDirection){
        if(client)await client.game.update({where:{id:gameId},data:{scoreDirection:parsed.data.scoreDirection}});
        else await setGameScoreDirection(gameId,parsed.data.scoreDirection);
      }
      const resolved:{playerId:string;score:number|null}[]=[];
      for(const line of lines){
        const player=await findOrCreatePlayer(line.name,client);
        resolved.push({playerId:player.id,score:line.score});
      }
      return createPlayWithScores({gameId,outsideTitle,memory:parsed.data.memory,durationSeconds:parsed.data.durationSeconds,roundCount:parsed.data.roundCount,playedAt:new Date(parsed.data.playedAt),context:parsed.data.context,direction:parsed.data.scoreDirection,lines:resolved,coopWon:parsed.data.coopWon},client);
    };
    const {liveDraftId}=parsed.data;
    const payload={...parsed.data,liveDraftId:undefined,griottePartyId:undefined};
    const binding=draftId?{id:draftId,ownerId:session.user.id,gameId,startedAt:new Date(parsed.data.playedAt),roster:lines.map(l=>l.name),payload}:null;
    const play=binding
      ? await (liveDraftId?finishLiveDraft:finishBoundParty)(binding,makePlay)
      : await makePlay();

    revalidatePath("/");
    revalidatePath("/parties/nouvelle");
    if (gameId) revalidatePath(`/library/${gameId}`);
    revalidatePath("/history");
    revalidatePath("/bilan");
    revalidatePath("/defis");

    return { ok: true, playId: play.id };
  } catch (err) {
    if(err instanceof LiveDraftAlreadyClosed)return {ok:false,error:err.reason==="saved"?"Cette partie est déjà enregistrée. Consulte le journal : cet onglet n’a rien modifié.":"Cette partie a été abandonnée depuis un autre onglet. Reviens à Jouer pour en démarrer une nouvelle."};
    logger.error("logFinishedPlayAction", { err });
    return { ok: false, error: "Erreur lors de l'enregistrement." };
  }
}
