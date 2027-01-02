import {describe,expect,it,vi,afterEach,beforeEach} from "vitest";
const m=vi.hoisted(()=>({auth:vi.fn(),enabled:vi.fn(),scope:vi.fn(),browse:vi.fn(),article:vi.fn(),prompt:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/auth",()=>({auth:m.auth}));
vi.mock("@/server/griotte-safe-authority",()=>({safeSessionsEnabled:()=>false}));
vi.mock("@/server/griotte-catalogue-authority",()=>({catalogueAuthorityEnabled:m.enabled,catalogueScope:m.scope}));
vi.mock("@/lib/griotte/catalogue-authority",()=>({catalogueBrowse:m.browse,catalogueArticle:m.article,catalogueMissingPrompt:m.prompt}));
import {POST} from "@/app/api/griotte/catalogue-reference/route";
const origin="https://mpg.example.invalid";
const request=(body:unknown,host=origin)=>new Request(origin+"/api/griotte/catalogue-reference",{method:"POST",headers:{"Content-Type":"application/json",Origin:host},body:JSON.stringify(body)});
const good={op:"catalogue",gameId:"game",query:"",facts:{}};
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv("AUTH_URL",origin);m.auth.mockResolvedValue({user:{id:"owner"}});m.enabled.mockReturnValue(true);m.scope.mockResolvedValue({identity:"private scope"});m.browse.mockReturnValue({status:"catalogue",revision:"a".repeat(64),items:[],prompt:null});});
afterEach(()=>vi.unstubAllEnvs());
describe("R51 catalogue-reference HTTP boundary",()=>{
 it("disabled and unauthorized and cross-origin fail before source reads",async()=>{m.enabled.mockReturnValue(false);expect((await POST(request(good))).status).toBe(404);m.enabled.mockReturnValue(true);m.auth.mockResolvedValue(null);expect((await POST(request(good))).status).toBe(401);m.auth.mockResolvedValue({user:{id:"owner"}});expect((await POST(request(good,"https://foreign.invalid"))).status).toBe(403);expect(m.scope).not.toHaveBeenCalled();});
 it("invalid context, overlong body, request-supplied path/authority rejected",async()=>{for(const b of [{...good,gameId:"../foreign"},{...good,source:"/private/file"},{...good,facts:{mode:["a"]}},{...good,facts:{bad:true}},{...good,query:"x".repeat(2048)}])expect((await POST(request(b))).status).toBe(400);expect(m.scope).not.toHaveBeenCalled();});
 it("owner-scoped response no-store; blocked scope doesn't expose a guide",async()=>{const r=await POST(request(good));expect(r.status).toBe(200);expect(r.headers.get("cache-control")).toContain("no-store");expect(m.scope).toHaveBeenCalledWith("owner","game");expect(await r.json()).toMatchObject({status:"catalogue",items:[]});m.scope.mockResolvedValue(null);const denied=await POST(request(good));expect(await denied.json()).toEqual({status:"blocked"});});
 it("article never accepts unconfirmed gate body; returns only reviewed prompt",async()=>{m.article.mockReturnValue({status:"withheld",gate:{state:"inconnu",missing:["module:extra"]}});m.prompt.mockReturnValue({key:"module:extra",label:"Extension ?",help:"Vérifie la boîte."});const r=await POST(request({op:"article",gameId:"game",id:"but-du-jeu",revision:"a".repeat(64),facts:{}}));expect(await r.json()).toEqual({status:"withheld",state:"inconnu",prompt:{key:"module:extra",label:"Extension ?",help:"Vérifie la boîte."}});});
});


describe("R55B borne question libre",()=>{
 it("accepte 400 caractères exactement, sans tronquer et sans lire les sources au-delà",async()=>{
  const query="question fictive ".repeat(23).padEnd(400,"?");
  expect(query.length).toBe(400);
  const result=await POST(request({...good,query}));expect(result.status).toBe(200);
  expect(m.browse).toHaveBeenCalledWith({identity:"private scope"},query,{});
  m.scope.mockClear();m.browse.mockClear();
  expect((await POST(request({...good,query:query+"!"}))).status).toBe(400);
  expect(m.scope).not.toHaveBeenCalled();expect(m.browse).not.toHaveBeenCalled();
 });
});
