// R53 private filesystem primitives. No browser/MCP route imports this module.
import "server-only";
import path from "node:path";
import {constants} from "node:fs";
import {createHash,randomUUID} from "node:crypto";
import {open,lstat,realpath,mkdir,link,rm} from "node:fs/promises";
import {r53Digest} from "@/lib/griotte/catalogue-production-plan";

const MAX_JSON=4*1024*1024;
export const R53_MAX_JSON=MAX_JSON;
export const R53_MAX_ASSET=8*1024*1024;
export const R53_MAX_BATCH_BYTES=1024**3;
const same=(a:{dev:number;ino:number;size:number;mtimeMs:number;ctimeMs:number},b:typeof a)=>
  a.dev===b.dev&&a.ino===b.ino&&a.size===b.size&&a.mtimeMs===b.mtimeMs&&a.ctimeMs===b.ctimeMs;

export async function r53Directory(directory:string,privateMode=false){
  if(process.platform!=="linux"||typeof constants.O_NOFOLLOW!=="number")throw Error("R53 requires a Linux local operator and O_NOFOLLOW.");
  if(!path.isAbsolute(directory)||path.resolve(directory)!==directory||await realpath(directory)!==directory)throw Error("Directory outside canonical private target.");
  const s=await lstat(directory);
  if(!s.isDirectory()||s.isSymbolicLink()||(privateMode&&(s.mode&0o077)!==0))throw Error("Private directory requirement failed.");
  return directory;
}
function within(root:string,relative:string){
  if(!relative||path.isAbsolute(relative)||relative.includes("\\")||relative.split("/").some(part=>!part||part==="."||part===".."))throw Error("Invalid relative file.");
  const file=path.resolve(root,relative);
  if(!file.startsWith(root+path.sep))throw Error("Path outside private root.");
  return file;
}
async function inspectFile(root:string,relative:string,max:number,collect:boolean){
  if(!Number.isSafeInteger(max)||max<1)throw Error("Invalid file bound.");
  const file=within(root,relative);
  if(await realpath(file)!==file)throw Error("Private file path changed.");
  const named=await lstat(file);
  if(!named.isFile()||named.isSymbolicLink()||named.size<1||named.size>max)throw Error("Private file not regular or bounded.");
  const fd=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  try{
    const before=await fd.stat();
    if(!before.isFile()||!same(named,before))throw Error("File changed before read.");
    const hash=createHash("sha256"),all=collect?Buffer.alloc(before.size):null;
    const window=all??Buffer.alloc(Math.min(before.size,256*1024));
    let offset=0;
    while(offset<before.size){
      const size=Math.min(before.size-offset,collect?before.size:window.length);
      const {bytesRead}=await fd.read(window,collect?offset:0,size,offset);
      if(!bytesRead)throw Error("Private file truncated.");
      hash.update(window.subarray(collect?offset:0,(collect?offset:0)+bytesRead));
      offset+=bytesRead;
    }
    const after=await fd.stat(),still=await lstat(file);
    if(!same(before,after)||!same(after,still)||still.isSymbolicLink())throw Error("Private file changed during read.");
    return {sha256:hash.digest("hex"),bytes:before.size,data:all};
  }finally{await fd.close();}
}
export async function r53Read(root:string,relative:string,max=MAX_JSON,expect?:{sha256:string;bytes?:number}):Promise<Buffer>{
  const f=await inspectFile(root,relative,max,true);
  if(!f.data||expect&&(f.sha256!==expect.sha256||expect.bytes!==undefined&&f.bytes!==expect.bytes))throw Error("Private file fingerprint mismatch.");
  return f.data;
}
export async function r53FileReceipt(root:string,relative:string,max:number,expect?:{sha256:string;bytes:number}){
  const f=await inspectFile(root,relative,max,false);
  if(expect&&(f.sha256!==expect.sha256||f.bytes!==expect.bytes))throw Error("Private file receipt mismatch.");
  return {sha256:f.sha256,bytes:f.bytes};
}
export function r53Json(bytes:Buffer):unknown{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}
async function syncDirectory(dir:string){const fd=await open(dir,constants.O_RDONLY|constants.O_DIRECTORY);try{await fd.sync();}finally{await fd.close();}}
export async function r53Write(root:string,relative:string,bytes:Buffer){
  const dest=within(root,relative),parent=path.dirname(dest);
  await mkdir(parent,{recursive:true,mode:0o700});
  if(await realpath(parent)!==parent)throw Error("Unsafe stage parent.");
  const fd=await open(dest,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try{await fd.writeFile(bytes);await fd.sync();}finally{await fd.close();}
  await syncDirectory(parent);
}
export async function r53WriteJson(root:string,relative:string,value:unknown){await r53Write(root,relative,Buffer.from(JSON.stringify(value),"utf8"));}
export async function r53Publish(storage:string,name:string,bytes:Buffer,expectedSha:string){
  if(r53Digest(bytes)!==expectedSha||!/^(?:guide-[a-f0-9]{64}\.webp|griotte-reference-r53-[a-f0-9]{64}\.pdf)$/.test(name))throw Error("Invalid immutable publication.");
  const temp=".r53-"+randomUUID()+".tmp";
  await r53Write(storage,temp,bytes);
  const target=within(storage,name),source=within(storage,temp);
  try{
    try{await link(source,target);await syncDirectory(storage);}
    catch(e){if((e as NodeJS.ErrnoException).code!=="EEXIST")throw e;}
    await r53FileReceipt(storage,name,bytes.length,{sha256:expectedSha,bytes:bytes.length});
  }finally{
    // Only the exclusively created temporary path, never a published asset.
    await rm(source);await syncDirectory(storage);
  }
}
