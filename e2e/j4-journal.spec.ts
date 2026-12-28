import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loginAsOwner } from "./helpers";
import { E2E_OWNER } from "./global-setup";

test("J4 : chronologie responsive, recherche, détail, profil et podium partagé", async ({ page, context, request }, testInfo) => {
  test.setTimeout(150_000);
  const db = new PrismaClient({ datasources: { db: { url: process.env.E2E_DATABASE_URL } } });
  const suffix = randomUUID().slice(0, 7);
  const names = [`Éloïse ${suffix}`, `Malo ${suffix}`, `Jeanne ${suffix}`, `Lou ${suffix}`];
  const players = await Promise.all(names.map(name => db.player.create({ data: { name, nameKey: name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase() } })));
  const title = "Chronologie " + suffix + " : titre très long pour éprouver la liste";
  const game = await db.game.create({ data: { name: title, slug: randomUUID(), minPlayers: 1, maxPlayers: 4 } });
  const outsideTitle = "Hors collection " + suffix;
  const outside = await db.game.create({ data: { name: outsideTitle, slug: randomUUID(), journalKey: outsideTitle.toLowerCase(), partedAt: new Date(), minPlayers: 1, maxPlayers: 4 } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: E2E_OWNER.email } });
  const night = await db.night.create({ data: { ownerId: owner.id, date: new Date(), shareCode: randomUUID(), title: "Soirée spéciale " + suffix } });
  try {
    const now = Date.now();
    const wonBy = [0,0,0,0,0,1,1,1,1,2,2,2,3,3,3];
    for (const [i, winner] of wonBy.entries()) {
      await db.play.create({ data: { gameId: game.id, playedAt: new Date(now - i * 3600000), durationSeconds: 6970,
        playersCount: 4, roundCount: 3, memory: i === 0 ? "Souvenir de recette " + suffix : null,
        ...(i===0?{nightId:night.id,context:"SOIREE" as const}:{}),
        scores: { create: players.map((player,j) => ({ playerId: player.id, score: j===winner?0:10+j, won:j===winner })) } } });
    }
    const newest = await db.play.findFirstOrThrow({ where: { gameId: game.id }, orderBy: { playedAt: "desc" } });
    for (let i=0;i<32;i++) await db.play.create({data:{gameId:game.id,playedAt:new Date(now-(i+3)*86400000)}});
    const old = await db.play.findFirstOrThrow({ where: { gameId: game.id }, orderBy: { playedAt: "asc" } });
    const outsidePlay = await db.play.create({ data: { gameId: outside.id, playedAt: new Date(now+100), context: "EXTERIEUR", memory: "Souvenir extérieur " + suffix,
      scores: { create: players.slice(0,2).map(p=>({playerId:p.id,score:null,won:true})) } } });

    // Owner-only routes and data.
    for(const url of ["/history", "/leaderboard", "/amis", "/amis/"+players[0].id]) {
      const response = await request.get(url, { maxRedirects: 0 });
      expect(response.status()).toBeGreaterThanOrEqual(300);
      expect(response.status()).toBeLessThan(400);
    }
    await loginAsOwner(page);
    await context.addCookies([{ name:"mpg_theme",value:"system",url:testInfo.project.use.baseURL! }]);
    const noOverflow = async () => {
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    };
    const gameQuery = encodeURIComponent(game.id);
    for (const [width, height] of [[320,680],[390,844],[1440,1000]]) {
      await page.setViewportSize({width,height});
      for (const colorScheme of ["light","dark"] as const) {
        await page.emulateMedia({ colorScheme, reducedMotion:"reduce" });
        await page.goto("/history?jeu="+gameQuery);
        await expect(page.locator("[data-journal-timeline]")).toBeVisible();
        const row = page.locator(`[data-journal-play="${newest.id}"]`);
        await expect(row).toBeVisible();
        await noOverflow();
        // Le journal peuplé doit aussi respecter le libellé visible dans le nom accessible.
        if (width === 390) {
          const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          expect(violations, JSON.stringify(violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) })))).toEqual([]);
        }
        await row.click();
        const detail = width < 1024 ? page.getByRole("dialog",{name:"Détail de la partie"}) : page.getByRole("complementary",{name:"Détail de la partie"});
        await expect(detail.locator("blockquote")).toContainText("Souvenir de recette " + suffix);
        await expect(detail).toContainText("01:56:10");
        await expect(detail).toContainText("3 manches");
        const winner = detail.locator("li").filter({hasText:names[0]});
        await expect(winner).toContainText("Victoire");
        await expect(winner).toContainText("0");
        await expect(detail.getByRole("link",{name:"Voir la soirée"})).toHaveAttribute("href", "/nights/"+night.id);
        await expect(detail.getByRole("link",{name:"Rejouer"})).toHaveAttribute("href","/parties/nouvelle?jeu="+game.id);
        await noOverflow();
        if(width<1024){
          await detail.getByRole("button",{name:"Fermer"}).click();
          await expect(row).toBeFocused();
        }
        await page.goto("/amis/"+players[0].id);
        await expect(page.getByRole("heading",{level:1,name:names[0]})).toBeVisible();
        await expect(page.getByRole("region",{name:"Parties en commun"})).toBeVisible();
        await expect(page.getByRole("button",{name:/son jeton/})).toBeVisible();
        await noOverflow();
        await page.goto("/leaderboard?jeu="+gameQuery);
        const ranking=page.getByRole("list",{name:"Classement des victoires"});
        await expect(ranking.locator("li")).toHaveCount(4);
        await expect(ranking.locator("li").nth(2)).toContainText(names[2]);
        await expect(ranking.locator("li").nth(2).getByLabel("Rang 3")).toBeVisible();
        await expect(ranking.locator("li").nth(3).getByLabel("Rang 3")).toBeVisible();
        const podium=page.getByLabel("Podium",{exact:true});
        await expect(podium).toContainText(names[2]);
        await expect(podium).toContainText(names[3]);
        await noOverflow();
        if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`j4-classements-${width}-${colorScheme}.png`),animations:"disabled"});
      }
    }
    // Deep link opens the historical page (not just the first 30).
    await page.setViewportSize({width:390,height:844});
    await page.goto(`/history?jeu=${gameQuery}&page=1&partie=${old.id}#partie-${old.id}`);
    const oldDetail = page.getByRole("dialog",{name:"Détail de la partie"});
    await expect(oldDetail.locator("[data-journal-detail]")).toHaveAttribute("data-journal-detail",old.id);
    await oldDetail.getByRole("button",{name:"Fermer"}).click();
    await expect(page.locator(`li[id="partie-${old.id}"]`)).toHaveAttribute("aria-current","location");
    await expect(page.getByRole("navigation",{name:"Pages du journal"})).toContainText("2 / 2");
    // Search typing is not remounted while the server filters the full history.
    await page.goto("/history");
    const search=page.getByRole("searchbox",{name:"Rechercher une partie"});
    await search.fill("elo");
    await expect(page).toHaveURL(/q=elo/);
    await search.pressSequentially("ise "+suffix);
    await expect(page).toHaveURL(/q=eloise/);
    await expect(search).toHaveValue("eloise "+suffix);
    await expect(search).toBeFocused();
    await expect(page.locator(`[data-journal-play="${newest.id}"]`)).toBeVisible();
    await search.fill("Soiree speciale "+suffix);
    await expect(page.locator("[data-journal-play]")).toHaveCount(1);
    await expect(page.locator(`[data-journal-play="${newest.id}"]`)).toBeVisible();
    await search.fill("inconnu-inexistant-"+suffix);
    await expect(page.getByText("Aucune partie pour cette sélection.")).toBeVisible();
    await page.getByRole("button",{name:"Effacer les filtres"}).click();
    await page.getByRole("button",{name:"Hors collection",exact:true}).click();
    await page.locator(`[data-journal-play="${outsidePlay.id}"]`).click();
    const outsideDetail=page.getByRole("dialog",{name:"Détail de la partie"});
    await expect(outsideDetail).toContainText("Victoire partagée");
    await expect(outsideDetail.getByText("Victoire",{exact:true})).toHaveCount(2);
    await expect(outsideDetail.getByRole("link",{name:"J’ai acheté ce jeu"})).toBeVisible();
    await outsideDetail.getByText("Retirer du journal",{exact:true}).click();
    await expect(outsideDetail.getByText("Supprimer cette partie et ses scores ?")).toBeVisible();
    await expect(outsideDetail.getByRole("button",{name:"Retirer cette partie"})).toBeVisible();
    await outsideDetail.getByRole("button",{name:"Fermer"}).click();
    expect(await db.play.findUnique({where:{id:outsidePlay.id}})).not.toBeNull();

    await page.goto("/amis?q=eloise%20"+suffix);
    await expect(page.locator("[data-friend-directory] li")).toHaveCount(1);
    await page.locator("[data-friend-directory] li a").click();
    await expect(page).toHaveURL(new RegExp("/amis/"+players[0].id+"[?]"));
    await page.getByRole("link",{name:"Mes amis",exact:true}).click();
    await expect(page).toHaveURL(/\/amis\?q=/);
    await expect(page.getByRole("searchbox",{name:"Rechercher un ami"})).toHaveValue("eloise "+suffix);
  } finally {
    await db.game.deleteMany({where:{id:{in:[game.id,outside.id]}}});
    await db.night.delete({where:{id:night.id}});
    await db.player.deleteMany({where:{id:{in:players.map(p=>p.id)}}});
    await db.$disconnect();
  }
});
