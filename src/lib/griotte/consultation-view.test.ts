import { describe, expect, it } from "vitest";
import { rootSetupFactLabel, rootSetupPrompt } from "./consultation-view";

describe("Root setup consultation labels (presentation only)",()=>{
  it("explains global setup and preserves the exact enum order and wire values",()=>{
    const p=rootSetupPrompt("root","mode",["standard","alternate"]);
    expect(p?.label).toBe("Quelle mise en place globale utilisez-vous ?");
    expect(p?.help).toContain("appendice A");
    expect(p?.input).toEqual({kind:"enum",options:[
      {value:"standard",label:"Mise en place standard"},
      {value:"alternate",label:"Mise en place avancée"},
    ]});
    expect(rootSetupPrompt("root","mode",["alternate","standard"])?.input)
      .toEqual({kind:"enum",options:[
        {value:"alternate",label:"Mise en place avancée"},
        {value:"standard",label:"Mise en place standard"},
      ]});
  });
  it("explains the distinct faction method, including the two choices in advanced setup",()=>{
    const p=rootSetupPrompt("root","setup-method",["standard","cards"]);
    expect(p?.label).toBe("Comment installez-vous les factions ?");
    expect(p?.help).toContain("les deux méthodes sont possibles");
    expect(p?.input).toEqual({kind:"enum",options:[
      {value:"standard",label:"Instructions standard"},
      {value:"cards",label:"Carte de mise en place"},
    ]});
  });
  it.each([
    ["mode","standard","Mise en place globale : standard"],
    ["mode","alternate","Mise en place globale : avancée"],
    ["mode","unknown","Mise en place globale : inconnue"],
    ["setup-method","standard","Installation des factions : instructions standard"],
    ["setup-method","cards","Installation des factions : carte"],
    ["setup-method","unknown","Installation des factions : inconnue"],
  ])("formats %s=%s as %s",(key,value,label)=>{
    expect(rootSetupFactLabel("root",key,value)).toBe(label);
  });
  it.each(["eclipse","eternal"])("keeps all other edition copy unchanged (%s)",game=>{
    for(const key of ["mode","setup-method"] as const){
      expect(rootSetupPrompt(game,key,["standard","alternate"])).toBeNull();
      expect(rootSetupFactLabel(game,key,"standard")).toBeNull();
    }
  });
  it("never synthesizes a fact for a missing or foreign observation",()=>{
    expect(rootSetupPrompt("root","joueurs",["standard"])).toBeNull();
    expect(rootSetupFactLabel("root","module:options",true)).toBeNull();
    expect(rootSetupFactLabel("root","mode",undefined)).toBeNull();
    expect(rootSetupFactLabel("root","mode","cards")).toBeNull();
    expect(rootSetupFactLabel("root","setup-method","alternate")).toBeNull();
  });
});
