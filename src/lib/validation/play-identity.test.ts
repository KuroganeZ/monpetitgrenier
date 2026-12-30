import {describe,expect,it} from "vitest";
import {z} from "zod";
import {finishedPlaySchema,historicalMcpPlaySchema} from "./play";
const valid={playedAt:"2026-12-30T12:00:00.000Z",durationSeconds:123,lines:[{name:"Alice",score:"7"}]};
const uuid="b816c14f-1fb6-4df5-b0e3-892f8d4a3c15";
describe("draft identity at the MCP historical boundary",()=>{
 it("continues accepting an ordinary historical score with duration",()=>expect(historicalMcpPlaySchema.safeParse(valid).success).toBe(true));
 it("rejects live draft ID rather than silently discarding it",()=>expect(historicalMcpPlaySchema.safeParse({...valid,liveDraftId:uuid}).success).toBe(false));
 it("rejects legacy linked ID rather than silently discarding it",()=>expect(historicalMcpPlaySchema.safeParse({...valid,griottePartyId:uuid}).success).toBe(false));
 it("rejects mixed IDs at MCP",()=>expect(historicalMcpPlaySchema.safeParse({...valid,liveDraftId:uuid,griottePartyId:uuid}).success).toBe(false));
 it("publishes no live identity fields in the historical tool JSON schema",()=>{
  const schema=z.toJSONSchema(historicalMcpPlaySchema);
  expect(schema.properties).not.toHaveProperty("liveDraftId");
  expect(schema.properties).not.toHaveProperty("griottePartyId");
  expect(schema.additionalProperties).toBe(false);
 });
 it("keeps live draft ID available only on the explicit app action",()=>expect(finishedPlaySchema.safeParse({...valid,liveDraftId:uuid}).success).toBe(true));
});
