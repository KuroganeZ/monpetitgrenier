import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import {createHash} from "node:crypto";
import {mkdtemp,readFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
const m=vi.hoisted(()=>({game:vi.fn(),create:vi.fn(),find:vi.fn(),list:vi.fn(),guard:vi.fn()}));
vi.mock("server-only",()=>({}));vi.mock("@/lib/db",()=>({db:{game:{findUnique:m.game},gameRulebook:{create:m.create,findUnique:m.find,findMany:m.list}}}));vi.mock("@/server/griotte-raw-quarantine",()=>({rawRulesQuarantined:m.guard}));vi.mock("@/server/pdf-compress",()=>({compressPdf:vi.fn()}));
import {addCatalogueReferenceRulebook,addRulebook,isInternalReference,listRulebooksForBot,getRulebookFile,INTERNAL_REFERENCE_PREFIX} from "./rulebooks";
let folder:string;let name:string;
const bytes=Buffer.from("%PDF-1.4\nsynthetic fixture only\n");const sha=createHash("sha256").update(bytes).digest("hex");const input={gameId:"game",title:"Reference fixture",fileName:"fixture.pdf",bytes,expectedSha:sha};
beforeEach(async()=>{vi.resetAllMocks();folder=await mkdtemp(path.join(tmpdir(),"mpg-r51-book-"));vi.stubEnv("RULEBOOKS_DIR",folder);vi.stubEnv("MPG_R51_OPERATOR_INSTALL","1");m.guard.mockResolvedValue(false);m.game.mockResolvedValue({_count:{rulebooks:5}});m.create.mockImplementation(async ({data})=>{name=data.storedName;return {id:"book"}});m.list.mockResolvedValue([]);});
afterEach(async()=>{vi.unstubAllEnvs();await rm(folder,{recursive:true,force:true});});
describe("R51 private rulebook creation",()=>{
 it("requires operator flag and exact PDF SHA; never writes bad data",async()=>{vi.stubEnv("MPG_R51_OPERATOR_INSTALL","0");expect((await addCatalogueReferenceRulebook(input)).ok).toBe(false);vi.stubEnv("MPG_R51_OPERATOR_INSTALL","1");for(const bad of [{...input,expectedSha:"a".repeat(64)},{...input,fileName:"../bad.pdf"},{...input,bytes:Buffer.from("not pdf")}])expect((await addCatalogueReferenceRulebook(bad)).ok).toBe(false);expect(m.create).not.toHaveBeenCalled();});
 it("sixth through twelfth source allowed, owner retains exact bytes, private prefix and restrictive mode",async()=>{expect(await addCatalogueReferenceRulebook(input)).toEqual({ok:true,id:"book"});expect(isInternalReference(name)).toBe(true);expect((await readFile(path.join(folder,name))).equals(bytes)).toBe(true);expect((await stat(path.join(folder,name))).mode&0o777).toBe(0o600);m.find.mockResolvedValue({gameId:"game",fileName:"fixture.pdf",storedName:name});expect(await getRulebookFile("book")).toMatchObject({storedName:name});await listRulebooksForBot("game",5);expect(m.list.mock.calls[0][0].where.NOT).toEqual({storedName:{startsWith:INTERNAL_REFERENCE_PREFIX}});m.game.mockResolvedValue({_count:{rulebooks:12}});expect((await addCatalogueReferenceRulebook(input)).ok).toBe(false);});
 it("ordinary uploads do not accidentally become private or require operator flag",async()=>{vi.stubEnv("MPG_R51_OPERATOR_INSTALL","0");expect(await addRulebook(input)).toEqual({ok:true,id:"book"});expect(isInternalReference(name)).toBe(false);});
});
