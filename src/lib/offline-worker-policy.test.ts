import {readFileSync} from "node:fs";
import {createContext,runInContext} from "node:vm";
import {describe,it,expect} from "vitest";
const origin="https://recipe.test",path="/library/example/guide",stamp="x-grenier-offline-classified";
const rules=readFileSync("public/sw-rules.js","utf8"),worker=readFileSync("public/sw.js","utf8");
type Class="allow"|"deny"|"error"|"offline"|"slow"|"bad";
function lab(classification:Class, network:"slow"|"offline"|"ok", stamped=true){
 const stores=new Map<string,Map<string,Response>>();
 const absolute=(x:string|Request)=>new URL(typeof x==="string"?x:x.url,origin).href;
 const open=async(name:string)=>{
  if(!stores.has(name))stores.set(name,new Map());
  const m=stores.get(name)!;
  return {keys:async()=>[...m.keys()].map(x=>new Request(x)),delete:async(x:string|Request)=>m.delete(absolute(x)),
   put:async(x:string|Request,r:Response)=>{m.set(absolute(x),r);},
   match:async(x:string|Request,opts?:{ignoreSearch?:boolean})=>{
    const url=absolute(x),found=opts?.ignoreSearch?[...m.entries()].find(([k])=>new URL(k).pathname===new URL(url).pathname)?.[1]:m.get(url);return found?.clone();
   },add:async()=>{}};
 };
 let count=0;
 const ctx=createContext({
  self:{location:{href:origin+"/sw.js?v=test",origin},addEventListener:()=>{}},
  URL,Headers,Response,Request,AbortController,Date,Promise,console,clearTimeout,
  setTimeout:(fn:()=>void,ms:number)=>setTimeout(fn,Math.min(ms,10)),
  caches:{open,keys:async()=>[...stores.keys()],delete:async(n:string)=>stores.delete(n)},
  importScripts:()=>{},
  fetch:async(x:string|Request,opts?:{signal?:AbortSignal})=>{
   const url=absolute(x);if(url.includes("/api/offline/classification")){
    count++;
    if(classification==="offline")throw Error("offline");
    if(classification==="slow")return new Promise<Response>((_,reject)=>opts?.signal?.addEventListener("abort",()=>reject(Error("abort")),{once:true}));
    if(classification==="error")return new Response("",{status:503});
    if(classification==="bad")return Response.json({allowed:true,policy:"wrong"});
    return Response.json({allowed:classification==="allow",policy:"classified-v1"});
   }
   if(network==="offline")throw Error("offline");
   if(network==="slow")return new Promise<Response>(resolve=>setTimeout(()=>resolve(new Response("LIVE",{headers:{"content-type":"text/html"}})),35));
   return new Response("LIVE",{headers:{"content-type":"text/html"}});
  }
 });
 runInContext(rules,ctx);runInContext(worker,ctx);
 const init=async()=>{
  const cache=await open("grenier-pages-classified-v1-test");
  const h:Record<string,string>={"content-type":"text/html"};if(stamped)h[stamp]="classified-v1";
  await cache.put(path+"?other=1",new Response("CACHED",{headers:h}));
  await cache.put("/hors-ligne",new Response("OFFLINE",{headers:{[stamp]:"classified-v1"}}));
 };
 return {init,run:async()=>{
  const tasks:Promise<unknown>[]=[];
  const r:Response=await ctx.handlePage({request:new Request(origin+path),waitUntil:(p:Promise<unknown>)=>tasks.push(p)});
  const body=await r.text();await Promise.all(tasks);return {body,reads:count,stored:await (await open("grenier-pages-classified-v1-test")).match(path+"?other=1")!==undefined};
 }};
}
describe("actual worker VM offline timeout and classification",()=>{
 it.each(["deny","error","slow","bad"] as const)("never returns stamped stale bytes on %s and a slow network",async cls=>{
  const l=lab(cls,"slow");await l.init();expect(await l.run()).toMatchObject({body:"LIVE",stored:false});
 });
 it("verified ordinary copy on slow network",async()=>{const l=lab("allow","slow");await l.init();expect(await l.run()).toMatchObject({body:"CACHED"});});
 it("verified copy on actual network failure",async()=>{const l=lab("offline","offline");await l.init();expect(await l.run()).toMatchObject({body:"CACHED"});});
 it("unmarked old bytes cannot be returned on network failure",async()=>{const l=lab("offline","offline",false);await l.init();expect(await l.run()).toMatchObject({body:"OFFLINE"});});
 it("unmarked old bytes cannot be returned on timeout",async()=>{const l=lab("allow","slow",false);await l.init();expect(await l.run()).toMatchObject({body:"LIVE"});});
 it("explicit denial with unavailable content clears stale bytes",async()=>{const l=lab("deny","offline");await l.init();expect(await l.run()).toMatchObject({body:"OFFLINE",stored:false});});
});
