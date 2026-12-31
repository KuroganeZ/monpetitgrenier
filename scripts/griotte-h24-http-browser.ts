import assert from "node:assert/strict";
import { hash } from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { chromium, expect, type Page } from "@playwright/test";
import guide from "../e2e/fixtures/guide-exemple.json";

const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const click = (p: Page, name: string) => p.getByRole("button", { name, exact: true }).click();

async function main() {
  const url = process.env.DATABASE_URL;
  if (process.env.MPG_H24_HTTP_TEST !== "1" || !url || url !== process.env.E2E_DATABASE_URL ||
      new URL(url).hostname !== "127.0.0.1" || !process.env.CHROMIUM_PATH) {
    throw Error("Dedicated H24 HTTP recipe database and browser only");
  }
  const db = new PrismaClient();
  const games = [];
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--no-proxy-server",
      "--host-resolver-rules=MAP h24-recipe.test 127.0.0.1"],
  });
  const errors: string[] = [];
  try {
    await db.user.upsert({
      where: {email: "e2e@example.com"},
      update: {passwordHash: await hash("e2e-password-123", 10)},
      create: {email: "e2e@example.com", name: "HTTP E2E Owner", passwordHash: await hash("e2e-password-123", 10)},
    });
    for (const [bggId, name, slug] of [[237182, "E2E Root", "h24-root"], [246900, "E2E Eclipse", "h24-eclipse"], [424981, "E2E Eternal Decks", "h24-eternal"]] as const) {
      const game = await db.game.upsert({where:{bggId}, update:{}, create:{bggId,name,slug,minPlayers:2,maxPlayers:6}});
      const content = {...guide, jeu:{...guide.jeu,nom:name,editionConnue:"Fixture synthétique de recette"}};
      await db.rulesGuide.upsert({where:{gameId:game.id},update:{content},create:{gameId:game.id,content}});
      games.push(game);
    }
    const p = await browser.newPage({viewport:{width:390,height:844},serviceWorkers:"block"});
    p.setDefaultTimeout(20_000);
    p.on("pageerror", e => errors.push(e.message));
    // Sandbox fallback: explicitly emulate the missing HTTP-only capability on
    // loopback, without claiming that the page itself is a non-secure origin.
    const shim = process.env.MPG_H24_HTTP_SHIM === "1";
    if (shim) await p.addInitScript(() => Object.defineProperty(crypto,"randomUUID",{value:undefined}));
    const base = shim ? "http://127.0.0.1:31424" : "http://h24-recipe.test:31424";
    await p.goto(base + "/login");
    const caps = await p.evaluate(() => ({
      secure: window.isSecureContext, randomUUID: typeof crypto.randomUUID, randomValues: typeof crypto.getRandomValues,
    }));
    assert.deepEqual(caps,{secure:shim,randomUUID:"undefined",randomValues:"function"});
    console.log(shim ? "Loopback with explicit missing-randomUUID shim" : "Actual non-secure origin verified", caps);
    await p.getByLabel("Email").fill("e2e@example.com");
    await p.getByLabel("Mot de passe").fill("e2e-password-123");
    await click(p,"Se connecter");
    await p.waitForURL(u => !u.pathname.startsWith("/login"),{timeout:40_000});
    const ids = new Set<string>();
    for (const game of games) {
      await p.goto(base + "/griotte/arbitrer");
      await click(p,game.name);
      await click(p,"Commencer · édition confirmée");
      await expect(p).toHaveURL(/\?case=/);
      const id = new URL(p.url()).searchParams.get("case")!;
      assert.match(id,uuidV4);
      assert.equal((await db.griotteCase.findUniqueOrThrow({where:{id}})).gameId,game.id);
      ids.add(id);
      await p.reload();
      await expect(p.getByRole("button",{name:"Je ne sais pas",exact:true})).toBeVisible();
      console.log("Start, persistence and reload:",game.name);
    }
    assert.equal(ids.size,3);
    const eclipse=games[1];
    await p.goto(base + "/parties/en-cours?jeu=" + eclipse.id);
    const inputs=p.getByLabel("Prénom du joueur",{exact:true});
    await expect(inputs.first()).toBeVisible();
    for(let i=await inputs.count();i>2;i--) await p.getByRole("button",{name:/^Retirer /}).last().click();
    if(await inputs.count()===1) await click(p,"Ajouter un joueur");
    await inputs.nth(0).fill("HTTP Alice");await inputs.nth(1).fill("HTTP Bob");await click(p,"C'est parti");
    await expect(p.getByRole("button",{name:"Terminer la partie",exact:true})).toBeVisible();
    const draftId=await p.evaluate(gameId=>JSON.parse(localStorage.getItem("mpg:partie-en-cours:"+gameId)||"{}").liveDraftId,eclipse.id);
    assert.match(draftId,uuidV4);
    await click(p,"Arbitrer cette partie avec Griotte");
    await expect(p.getByText("Partie liée : "+eclipse.name,{exact:true})).toBeVisible();
    await click(p,"Commencer · édition confirmée");
    await expect(p).toHaveURL(/\?case=/);
    const linkedId=new URL(p.url()).searchParams.get("case")!;
    assert.match(linkedId,uuidV4);assert.notEqual(linkedId,draftId);
    assert.equal(new URL(p.url()).searchParams.get("party"),draftId);
    assert.equal((await db.griotteCase.findUniqueOrThrow({where:{id:linkedId},include:{physicalEvent:true}})).physicalEvent?.partyId,draftId);
    console.log("Live draft, linking and linked arbitration succeed without randomUUID");
    await p.goto(base+"/griotte/arbitrer");
    await click(p,"E2E Eclipse");
    const count=await db.griotteCase.count();
    await p.evaluate(()=>Object.defineProperty(crypto,"getRandomValues",{value:undefined}));
    await click(p,"Commencer · édition confirmée");
    await expect(p.getByRole("alert").filter({hasText:"Impossible de créer une identité sécurisée."})).toContainText("Impossible de créer une identité sécurisée.");
    assert.equal(await db.griotteCase.count(),count);
    assert.deepEqual(errors,[]);
    console.log("Secure entropy failure: visible error, no case created, no uncaught browser errors");
  } finally {await browser.close(); await db.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
