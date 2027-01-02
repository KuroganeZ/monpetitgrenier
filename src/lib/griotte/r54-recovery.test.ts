import {describe,it,expect} from "vitest";
import {classifyPrivateRecovery,assertPrivateRecoveryNonce} from "./r54-recovery";
import {r53Digest} from "./catalogue-production-plan";

const before="a".repeat(64),after="b".repeat(64),stale="c".repeat(64),nonce="d".repeat(64);
describe("Private recovery never treats precommit receipt as committed proof",()=>{
 it("selects mutation eligibility only from exact live after-state",()=>{
  expect(classifyPrivateRecovery(before,before,after)).toBe("before");
  expect(classifyPrivateRecovery(after,before,after)).toBe("after");
  expect(classifyPrivateRecovery(stale,before,after)).toBe("stale");
  expect(classifyPrivateRecovery(after,before)).toBe("stale");
  expect(classifyPrivateRecovery(before,before,before)).toBe("before");
 });
 it("requires exact nonce in addition to live CAS proof, rejects invalid fingerprints",()=>{
  expect(()=>assertPrivateRecoveryNonce(nonce,r53Digest(Buffer.from(nonce)))).not.toThrow();
  expect(()=>assertPrivateRecoveryNonce(stale,r53Digest(Buffer.from(nonce)))).toThrow();
  expect(()=>classifyPrivateRecovery("incorrect",before,after)).toThrow();
  expect(()=>classifyPrivateRecovery(after,before,"incorrect")).toThrow();
 });
});
