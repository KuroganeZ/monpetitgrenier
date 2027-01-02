import { beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "../../e2e/fixtures/guide-exemple.json";
const m = vi.hoisted(() => ({ user: vi.fn(), users: vi.fn(), update: vi.fn(), games: vi.fn(), notes: vi.fn(), guides: vi.fn(), guide: vi.fn(), game: vi.fn(), gameDetail: vi.fn(), note: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: {
  user: { findUnique: m.user, findMany: m.users, update: m.update },
  game: { findMany: m.games, findUnique: m.game, findFirst: m.gameDetail }, personalGameNote: { findMany: m.notes, findFirst: m.note },
  rulesGuide: { findMany: m.guides, findFirst: m.guide },
} }));
import { getWorkspaceGuestCatalogue, getSharedLibrary, getWorkspaceGuestCode, resolveLibraryAccess, renewWorkspaceGuestCode, disableWorkspaceGuest } from "./library-share";
import { getGameForLibraryShare } from "./games";
import { getRulesGuideForLibraryShare, listWorkspaceGuestGuides } from "./rules-guide";
const code = "g56_" + "A".repeat(43), legacy = "AbCdEf123456";
const owner = { id: "owner", name: "Owner fixture", workspaceGuestCode: code };
const baseGame = { name: "Verger fictif", slug: "verger-fictif", bggId: null, imageUrl: null, thumbnailUrl: null, parentGame: null };
const guideRow = { gameId: "game", content: fixture, updatedAt: new Date(), game: baseGame };
beforeEach(() => {
  vi.resetAllMocks(); m.user.mockImplementation(async ({ where }) => where.libraryShareCode === legacy ? owner : null); m.users.mockResolvedValue([owner]);
  m.games.mockResolvedValue([{ id: "game", name: "Verger" }]); m.notes.mockResolvedValue([{ gameId: "game", rating: 7.5 }]);
  m.gameDetail.mockResolvedValue({...baseGame,id:"game",rulesGuide:{id:"guide"}}); m.note.mockResolvedValue({rating:8,comment:"Test"});
  m.guides.mockResolvedValue([guideRow]); m.guide.mockResolvedValue(guideRow); m.game.mockResolvedValue({ ...baseGame, rulesGuide: { content: fixture } });
});
describe("R56 revocable guest scopes", () => {
  it("resolves distinct keys, refuses malformed/unrecognized tokens, does not promote legacy", async () => {
    expect(await resolveLibraryAccess(code)).toEqual({ ownerId: owner.id, ownerName: owner.name, workspace: true });
    expect(m.users.mock.calls[0][0]).toEqual({ take: 2, select: { id: true, name: true, workspaceGuestCode: true } });
    expect(await resolveLibraryAccess(legacy)).toMatchObject({ workspace: false });
    for (const bad of ["", "g56_", "g56_"+"B".repeat(43), "X".repeat(129)]) expect(await resolveLibraryAccess(bad)).toBeNull();
  });
  it("rotates 256-bit tokens and disables only workspace field", async () => {
    const first = await renewWorkspaceGuestCode("owner"), second = await renewWorkspaceGuestCode("owner");
    expect(first).toMatch(/^g56_[A-Za-z0-9_-]{43}$/); expect(second).not.toBe(first);
    expect(m.update.mock.calls[0][0]).toEqual({ where: { id: "owner" }, data: { workspaceGuestCode: first }, select:{id:true} });
    await disableWorkspaceGuest("owner"); expect(m.update.mock.lastCall?.[0]).toEqual({ where: { id: "owner" }, data: { workspaceGuestCode: null }, select:{id:true} });
  });
  it("reads only ratings of the sole owner when the explicit workspace code is supplied", async () => {
    expect((await getSharedLibrary(legacy))?.workspace).toBe(false); expect(m.notes).not.toHaveBeenCalled();
    expect(await getSharedLibrary(code)).toMatchObject({workspace:true,games:[{personalNote:{rating:7.5}}]});
    expect(m.notes).toHaveBeenCalledWith({where:{userId:"owner",gameId:{in:["game"]}},select:{gameId:true,rating:true}});
    expect(m.games.mock.lastCall?.[0].where).toEqual({partedAt:null,parentGameId:null});
    m.users.mockResolvedValue([]); expect(await getSharedLibrary(code)).toBeNull();
  });
  it("catalogue returns safe titles, not guide content or source; legacy link cannot access it",async()=>{
    expect(await listWorkspaceGuestGuides(code,"récolter")).toEqual([{id:"game",name:"Verger fictif",imageUrl:null,thumbnailUrl:null,learning:false,updatedAt:guideRow.updatedAt.toISOString(),hits:["Récolter","Verger"]}]);
    expect(await listWorkspaceGuestGuides(legacy,"")).toBeNull();expect(m.guides).toHaveBeenCalledTimes(1);
    m.users.mockResolvedValue([]);expect(await listWorkspaceGuestGuides(code,"récolter")).toBeNull();
  });
  it("R58 catalogue selects only authorized public fields/owner rating and rechecks authorization",async()=>{
    expect(await getWorkspaceGuestCatalogue(legacy)).toBeNull();expect(m.games).not.toHaveBeenCalled();
    expect(await getWorkspaceGuestCatalogue(code)).toMatchObject([{id:"game",personalNote:{rating:7.5}}]);
    expect(m.games.mock.lastCall?.[0].where).toEqual({partedAt:null});
    const select=m.games.mock.lastCall?.[0].select;
    for(const key of ["personalNote","loans","playedBefore","storageLocation","nightGames","rulesGuide","plays","partedAt","gameFocuses"])expect(select).not.toHaveProperty(key);
    expect(m.notes.mock.lastCall?.[0]).toMatchObject({where:{userId:"owner"},select:{gameId:true,rating:true}});
    m.users.mockResolvedValueOnce([owner]).mockResolvedValueOnce([]);expect(await getWorkspaceGuestCatalogue(code)).toBeNull();
  });
  it("denies Arcs family in catalogue and direct workspace guide even with legacy quarantine disabled", async () => {
    const p={...baseGame,name:"Arcs R56"}; m.guides.mockResolvedValue([{...guideRow,game:p}]);m.game.mockResolvedValue({...p,rulesGuide:{content:fixture}});
    expect(await listWorkspaceGuestGuides(code,"récolter")).toEqual([]);expect(await getRulesGuideForLibraryShare(code,"game")).toBeNull();expect(m.guide).not.toHaveBeenCalled();
  });
  it("fails closed when the global collection has more than one owner",async()=>{
    m.users.mockResolvedValue([owner,{id:"other",workspaceGuestCode:code}]);
    expect(await getSharedLibrary(code)).toBeNull();expect(await listWorkspaceGuestGuides(code,"récolter")).toBeNull();expect(await getRulesGuideForLibraryShare(code,"game")).toBeNull();expect(await getWorkspaceGuestCode(owner.id)).toBeNull();
    await expect(renewWorkspaceGuestCode(owner.id)).rejects.toThrow();expect(m.update).not.toHaveBeenCalled();expect(m.games).not.toHaveBeenCalled();expect(m.guides).not.toHaveBeenCalled();await disableWorkspaceGuest(owner.id);expect(m.update).toHaveBeenCalledTimes(1);
  });
  it("withholds a game and note if the workspace is revoked during their reads",async()=>{
    expect(await getGameForLibraryShare(code,"game")).toMatchObject({workspace:true,workspaceNote:{rating:8,comment:"Test"}});
    m.users.mockResolvedValueOnce([owner]).mockResolvedValueOnce([]);expect(await getGameForLibraryShare(code,"game")).toBeNull();
    expect(m.note.mock.lastCall?.[0]).toEqual({where:{userId:"owner",gameId:"game"},select:{rating:true,comment:true}});
  });
  it("withholds guide and guide catalogue revoked during their reads",async()=>{
    m.users.mockResolvedValueOnce([owner]).mockResolvedValueOnce([]);expect(await getRulesGuideForLibraryShare(code,"game")).toBeNull();
    m.users.mockResolvedValueOnce([owner]).mockResolvedValueOnce([]);expect(await listWorkspaceGuestGuides(code,"récolter")).toBeNull();
  });
  it("checks revocation on every guide request",async()=>{
    expect(await getRulesGuideForLibraryShare(code,"game")).not.toBeNull();m.users.mockResolvedValue([]);expect(await getRulesGuideForLibraryShare(code,"game")).toBeNull();expect(m.guide).toHaveBeenCalledTimes(1);
  });
});
