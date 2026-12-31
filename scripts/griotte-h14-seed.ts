import { db } from "@/lib/db";
import guide from "../e2e/fixtures/guide-exemple.json";
async function main(){
  if(process.env.MPG_GRIOTTE_H13_DB_TEST!=="1"||process.env.DATABASE_URL!==process.env.E2E_DATABASE_URL||new URL(process.env.DATABASE_URL??"invalid").hostname!=="127.0.0.1")throw Error("Dedicated loopback test DB only");
  for(const [bggId,name,slug] of [[237182,"E2E Root","h14-root"],[424981,"E2E Eternal Decks","h14-eternal"]] as const){
    const game=await db.game.upsert({where:{bggId},update:{},create:{name,slug,bggId,minPlayers:2,maxPlayers:6}});
    const content={...guide,jeu:{...guide.jeu,nom:name,editionConnue:"Fixture de test synthétique"}};
    await db.rulesGuide.upsert({where:{gameId:game.id},update:{content},create:{gameId:game.id,content}});
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
