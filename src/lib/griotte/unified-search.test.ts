import {describe,expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {rulesGuideSchema} from "@/lib/validation/rules-guide";
import {griotteSearchHits} from "./unified-search";
const fixture=()=>rulesGuideSchema.parse(JSON.parse(readFileSync("e2e/fixtures/guide-v2.json","utf8")));
describe("Griotte cross-game navigation search",()=>{
  it("finds a phrase in a rule body even when not in the title",()=>{
    const guide=fixture();
    const hits=griotteSearchHits(guide,"mélange la défausse");
    expect(hits.some(h=>h.id==="maree"&&h.title==="La marée")).toBe(true);
    expect(hits.every(h=>Object.keys(h).sort().join(",")==="detailOnly,id,kind,title")).toBe(true);
  });
  it("does not use a spoiler-only fiche as search evidence",()=>{
    const guide=fixture();
    const first=guide.fiches[0];
    const withSpoiler={...guide,fiches:[{...first,spoiler:true,detail:[{t:"p" as const,x:"zebracacheinconnue"}]},...guide.fiches.slice(1)]};
    expect(griotteSearchHits(withSpoiler,"zebracacheinconnue")).toEqual([]);
  });
  it("rejects empty or overly short searches",()=>expect(griotteSearchHits(fixture(),"a")).toEqual([]));
});
