import {describe,expect,it} from "vitest";
import {offlineTarget} from "./offline-classification";
describe("offline classification target",()=>{
 it.each(["/library/a","/library/a/guide","/library/a/guide/partie","/library/a/guide/fiche/a-b_2","/library/a/guide/theme/t","/library/a/guide/chemin/c","/library/a/guide/lexique","/library/a/guide/sources","/library/a/guide/demarrer","/library/a/guide/comparer","/library/a/guide/decouvrir"])("valid owner page %s",path=>expect(offlineTarget(path)).toEqual({kind:"game",id:"a"}));
 it("pdf metadata only",()=>expect(offlineTarget("/livrets/abc")).toEqual({kind:"pdf",id:"abc"}));
 it.each(["/","/library/new","/library/new/guide","/library/a/guide/importer","/library/a/guide/partager","/library/a/guide/visuels/x/y","/library/a/guide/fiche","/library/a/guide/fiche/x/y","//library/a","https://example.com/library/a","/library/a?x=1","/library/a#x","/library/../a","/library/a%2Fguide","/library/a\\guide","/livrets/a/","/n/code/livrets/a","/l/code/jeux/a/guide","/g/code/regles","/api/offline/classification","/livrets/"+"a".repeat(513)])("reject %s",path=>expect(offlineTarget(path)).toBeNull());
});
