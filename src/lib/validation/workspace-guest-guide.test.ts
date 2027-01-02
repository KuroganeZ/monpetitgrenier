import { describe, expect, it } from "vitest";
import fixture from "../../../e2e/fixtures/guide-v2.json";
import learning from "../../../e2e/fixtures/learning-pack/apprentissage.json";
import { rulesGuideSchema, workspaceGuestGuide } from "./rules-guide";
const secret="R56-PRIVATE-META-CANARY",url=`https://signed.invalid/rules.pdf?token=${secret}`,path=`/volume1/private/${secret}.pdf`;
describe("R56 public guide projection",()=>{
 it("preserves source labels/citations and strips filenames, URLs, source notes and unknown metadata",()=>{
  const raw=structuredClone(fixture) as typeof fixture & Record<string,unknown>;const pack=structuredClone(learning);
  raw.privateMetadata={url};Object.assign(raw.jeu,{id:"root",privateMetadata:path});Object.assign(raw.fiches[0],{privateMetadata:path});
  Object.assign(raw.sources[0],{label:"Livret",fichier:path,note:secret,privateHash:secret,role:"livret",statut:"utilisé"});
  Object.assign(raw,{questionsComprehension:[{question:"Que faire ?",reponse:"Piocher.",fiches:["maree"],privateMetadata:url}]});
  for(const c of pack.configurations){for(const ref of c.refsMateriel??[])Object.assign(ref,{url});for(const item of [...c.materiel,...c.etapes]){for(const ref of item.refs)Object.assign(ref,{url});if("visuels" in item)for(const v of item.visuels??[])Object.assign(v.source,{url});}}
  raw.apprentissageV1=pack;const stored=rulesGuideSchema.parse(raw),before=JSON.stringify(stored),g=workspaceGuestGuide(stored);
  expect(before).toContain(secret);expect(g).not.toBeNull();expect(JSON.stringify(g)).not.toContain(secret);expect(JSON.stringify(g)).not.toContain("signed.invalid");expect(JSON.stringify(stored)).toBe(before);
  expect(g?.jeu.id).toBe("root");expect(g?.sources[0]).toMatchObject({id:"livret",titre:"Livret de règles (fictif)",label:"Livret",pages:8,role:"livret",statut:"utilisé"});
  expect(g?.fiches[0].refs).toEqual(stored.fiches[0].refs);expect(g?.questionsComprehension).toMatchObject([{question:"Que faire ?",reponse:"Piocher."}]);expect(g?.apprentissageV1?.configurations[0].materiel[0].visuels?.[0].assetId).toBe("port");expect(rulesGuideSchema.safeParse(g).success).toBe(true);
 });
 it("preserves section punctuation and removes relative metadata path",()=>{const r=structuredClone(fixture);Object.assign(r.sources[0],{titre:"Règles / Errata",label:`private/${secret}.pdf`});r.fiches[0].refs![0].section="Mise en place / Matériel";const g=workspaceGuestGuide(rulesGuideSchema.parse(r));expect(g?.sources[0].titre).toBe("Règles / Errata");expect(g?.fiches[0].refs[0].section).toBe("Mise en place / Matériel");expect(JSON.stringify(g)).not.toContain(secret);});
 it("masks a source title, label or citation if it contains internal path or signed URL",()=>{const r=structuredClone(fixture);Object.assign(r.sources[0],{titre:path,label:url,role:`C:\\private\\${secret}.pdf`});r.fiches[0].refs![0].section=url;const g=workspaceGuestGuide(rulesGuideSchema.parse(r));expect(g?.sources[0].titre).toBe("Source livret");expect(g?.fiches[0].refs[0]).toEqual({doc:"livret",section:"Référence interne masquée",pages:[3]});expect(JSON.stringify(g)).not.toContain(secret);});
});
