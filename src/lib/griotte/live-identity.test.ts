import {describe,it,expect} from "vitest";
import {eventCoordinate,orientedRoster,partySchema,rosterSchema,sameRoster} from "./live-identity";
const partyId="00000000-0000-4000-8000-000000000001";
const binding={partyId,turn:1,actorSeat:2,ordinal:1,dieOrdinal:1};
describe("H15 declared live identity",()=>{
  it("same normalized roster only if same ordering",()=>{
    expect(rosterSchema.safeParse(["Alice"," ALICE "]).success).toBe(false);
    expect(rosterSchema.safeParse(["Chloé","Chloe"]).success).toBe(false);
    expect(sameRoster(["Chloé","B"],["chloe"," b "])).toBe(true);
    expect(sameRoster(["A","B"],["B","A"])).toBe(false);
    expect(orientedRoster(["A","B","C","D"],3)).toEqual(["C","D","A","B"]);
  });
  it("die identity independent of result and target; distinct die, action, actor, turn",()=>{
    const k=eventCoordinate("eclipse",binding,["A","B"]);
    expect(k).toEqual({kind:"eclipse",...binding});
    for(const change of [{dieOrdinal:2},{ordinal:2},{actorSeat:1},{turn:2}])expect(eventCoordinate("eclipse",{...binding,...change},["A","B"])).not.toEqual(k);
    expect(eventCoordinate("eclipse",{...binding,dieOrdinal:0},["A","B"])).toBeNull();
    expect(eventCoordinate("eternal",binding,["A","B"])).toBeNull();
    expect(eventCoordinate("eternal",{...binding,dieOrdinal:0},["A","B"])).not.toBeNull();
  });
  it("rejects foreign seat, malformed UUID and forged or invalid fields",()=>{
    expect(eventCoordinate("root",{...binding,dieOrdinal:0,actorSeat:3},["A","B"])).toBeNull();
    expect(eventCoordinate("root",{...binding,dieOrdinal:0},["A"])).toBeNull();
    expect(eventCoordinate("root",{...binding,dieOrdinal:0},["A","B","C","D","E","F","G"])).toBeNull();
    expect(eventCoordinate("eclipse",{...binding,turn:0},["A","B"])).toBeNull();
    expect(eventCoordinate("eclipse",{...binding,ordinal:1.5},["A","B"])).toBeNull();
    expect(eventCoordinate("eclipse",{...binding,partyId:"party"},["A","B"])).toBeNull();
    expect(partySchema.safeParse({id:partyId,gameId:"game",startedAt:"invalid",roster:["A","B"]}).success).toBe(false);
    expect(partySchema.safeParse({id:partyId,gameId:"game",startedAt:new Date().toISOString(),roster:["A","B"],ownerId:"other"}).success).toBe(false);
  });
});
