import {beforeEach,afterEach,describe,it,expect,vi} from "vitest";
import {MAX_PRIVATE_REFERENCE_PDF_BYTES} from "@/lib/validation/rulebook";
import {createHash} from "node:crypto";
import {mkdtemp,readFile,rm,stat} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
const m=vi.hoisted(()=>({game:vi.fn(),create:vi.fn(),find:vi.fn(),findFirst:vi.fn(),list:vi.fn(),guard:vi.fn()}));
vi.mock("server-only",()=>({}));vi.mock("@/lib/db",()=>({db:{game:{findUnique:m.game},gameRulebook:{create:m.create,findUnique:m.find,findFirst:m.findFirst,findMany:m.list}}}));vi.mock("@/server/griotte-raw-quarantine",()=>({rawRulesQuarantined:m.guard}));vi.mock("@/server/pdf-compress",()=>({compressPdf:vi.fn()}));
import {addCatalogueReferenceRulebook,addRulebook,isInternalReference,listRulebooksForBot,getRulebookFile,verifyRulebookForConsultation,INTERNAL_REFERENCE_PREFIX} from "./rulebooks";
let folder:string;let name:string;
const bytes=Buffer.from("%PDF-1.4\nsynthetic fixture only\n");const sha=createHash("sha256").update(bytes).digest("hex");const input={gameId:"game",title:"Reference fixture",fileName:"fixture.pdf",bytes,expectedSha:sha};
beforeEach(async()=>{vi.resetAllMocks();folder=await mkdtemp(path.join(tmpdir(),"mpg-r51-book-"));vi.stubEnv("RULEBOOKS_DIR",folder);vi.stubEnv("MPG_R51_OPERATOR_INSTALL","1");m.guard.mockResolvedValue(false);m.game.mockResolvedValue({_count:{rulebooks:5}});m.create.mockImplementation(async ({data})=>{name=data.storedName;return {id:"book"}});m.list.mockResolvedValue([]);});
afterEach(async()=>{vi.unstubAllEnvs();await rm(folder,{recursive:true,force:true});});
describe("R51 private rulebook creation",()=>{
 it("requires operator flag and exact PDF SHA; never writes bad data",async()=>{vi.stubEnv("MPG_R51_OPERATOR_INSTALL","0");expect((await addCatalogueReferenceRulebook(input)).ok).toBe(false);vi.stubEnv("MPG_R51_OPERATOR_INSTALL","1");for(const bad of [{...input,expectedSha:"a".repeat(64)},{...input,fileName:"../bad.pdf"},{...input,bytes:Buffer.from("not pdf")}])expect((await addCatalogueReferenceRulebook(bad)).ok).toBe(false);expect(m.create).not.toHaveBeenCalled();});
 it("sixth through twelfth source allowed, owner retains exact bytes, private prefix and restrictive mode",async()=>{expect(await addCatalogueReferenceRulebook(input)).toEqual({ok:true,id:"book"});expect(isInternalReference(name)).toBe(true);expect((await readFile(path.join(folder,name))).equals(bytes)).toBe(true);expect((await stat(path.join(folder,name))).mode&0o777).toBe(0o600);m.find.mockResolvedValue({gameId:"game",fileName:"fixture.pdf",storedName:name});expect(await getRulebookFile("book")).toMatchObject({storedName:name});await listRulebooksForBot("game",5);expect(m.list.mock.calls[0][0].where.NOT).toEqual({storedName:{startsWith:INTERNAL_REFERENCE_PREFIX}});m.game.mockResolvedValue({_count:{rulebooks:12}});expect((await addCatalogueReferenceRulebook(input)).ok).toBe(false);});
 it("R52 opens exact large operator PDFs, keeps ordinary legacy proof cap and rejects oversize",async()=>{
  const large=Buffer.alloc(49*1024*1024,65);large.write("%PDF-");const digest=createHash("sha256").update(large).digest("hex");
  expect(await addCatalogueReferenceRulebook({...input,bytes:large,expectedSha:digest})).toEqual({ok:true,id:"book"});
  m.findFirst.mockResolvedValue({id:"book",storedName:name,sizeBytes:large.length});
  expect(await verifyRulebookForConsultation("game","book",digest,large.length)).toEqual({id:"book",sha256:digest});
  expect(await verifyRulebookForConsultation("game","book","0".repeat(64),large.length)).toBeNull();
  m.findFirst.mockResolvedValue({id:"book",storedName:"ordinary.pdf",sizeBytes:large.length});
  expect(await verifyRulebookForConsultation("game","book",digest,large.length)).toBeNull();
  const oversized=Buffer.alloc(MAX_PRIVATE_REFERENCE_PDF_BYTES+1);oversized.write("%PDF-");
  expect((await addCatalogueReferenceRulebook({...input,bytes:oversized,expectedSha:digest})).ok).toBe(false);expect(m.create).toHaveBeenCalledTimes(1);
 });
 it("ordinary uploads do not accidentally become private or require operator flag",async()=>{vi.stubEnv("MPG_R51_OPERATOR_INSTALL","0");expect(await addRulebook(input)).toEqual({ok:true,id:"book"});expect(isInternalReference(name)).toBe(false);});
});
