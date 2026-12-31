import "server-only";
import path from "node:path";
import { constants } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import type { ConsultationPin } from "@/lib/griotte/consultation-pin";
import { authorizeQualificationPack, type AuthorizedPack } from "@/lib/griotte/qualification-pack";
import type { z } from "zod";
import type { consultationManifestSchema } from "@/lib/validation/griotte-consultation";

type Entry=z.infer<typeof consultationManifestSchema>;
const maxBytes=2*1024*1024;

// The filename is operator-controlled but never treated as a general path.
// Reading requires Linux O_NOFOLLOW, a regular file, a fixed directory,
// bounded bytes and exact pack digest. Client input never selects this file.
export async function readApprovedQualification(entry:Entry,pin:ConsultationPin):Promise<AuthorizedPack|null>{
  const q=entry.qualification;
  if(!q||!process.env.MPG_GRIOTTE_QUALIFICATION_PACKS_DIR||typeof constants.O_NOFOLLOW!=="number")return null;
  try{
    if(!/^[a-z0-9][a-z0-9-]{0,80}\.json$/.test(q.packFile))return null;
    const directory=await realpath(process.env.MPG_GRIOTTE_QUALIFICATION_PACKS_DIR);
    const target=path.join(/* turbopackIgnore: true */ directory,q.packFile);
    const metadata=await lstat(target);
    if(!metadata.isFile()||metadata.isSymbolicLink()||metadata.size<1||metadata.size>maxBytes||
      path.dirname(await realpath(target))!==directory)return null;
    const fd=await open(target,constants.O_RDONLY|constants.O_NOFOLLOW);
    try{
      const before=await fd.stat();
      if(!before.isFile()||before.dev!==metadata.dev||before.ino!==metadata.ino||before.size!==metadata.size)return null;
      const bytes=Buffer.alloc(before.size);
      let offset=0;
      while(offset<bytes.length){
        const {bytesRead}=await fd.read(bytes,offset,bytes.length-offset,offset);
        if(!bytesRead)return null;
        offset+=bytesRead;
      }
      const after=await fd.stat();
      if(after.dev!==before.dev||after.ino!==before.ino||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)return null;
      const latest=await lstat(target);
      if(!latest.isFile()||latest.dev!==after.dev||latest.ino!==after.ino||latest.size!==after.size||latest.mtimeMs!==after.mtimeMs||latest.ctimeMs!==after.ctimeMs)return null;
      const raw=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));
      const p=authorizeQualificationPack(raw,{edition:pin.edition,gameBggId:pin.bggId,guideId:pin.guideId,guideSha:entry.guideSha,packSha:q.packSha,sources:[{id:pin.sourceId,sha256:pin.sourceSha}]});
      if(!p||p.sources.length!==1)return null;
      const s=p.sources[0];
      if(s.title!==pin.sourceTitle||s.printedPages!==pin.pages||s.physicalPages!==("pdfPages" in pin?pin.pdfPages:pin.pages)||s.offset!==("pdfPageOffset" in pin?pin.pdfPageOffset:0))return null;
      return p;
    }finally{await fd.close();}
  }catch{return null;}
}
