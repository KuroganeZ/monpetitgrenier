import {describe,expect,it} from "vitest";
import {griotteArbiterHref,griotteGameHref,parseGriotteMode} from "./unified-navigation";
describe("Griotte unifiée · navigation",()=>{
  it("only accepts explicit supported modes",()=>{
    for(const mode of ["apprendre","consulter","arbitrer","objectif","materiel"])expect(parseGriotteMode(mode)).toBe(mode);
    for(const bad of [null,undefined,"","../admin","https://example.test",["apprendre"],"arbitrer&party=x"])expect(parseGriotteMode(bad)).toBeNull();
  });
  it("encodes game identity instead of interpreting paths or queries",()=>{
    expect(griotteGameHref("a/b?party=x","materiel")).toBe("/griotte/jeu/a%2Fb%3Fparty%3Dx?mode=materiel");
    expect(griotteArbiterHref("a&party=z","b&jeu=z")).toBe("/griotte/arbitrer?jeu=a%26party%3Dz&party=b%26jeu%3Dz");
  });
});
