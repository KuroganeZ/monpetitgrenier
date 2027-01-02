/** Recovery classifies exact snapshots, never a receipt alone. A prior durable
 * intent permits retry only when the live state is still the exact after-state. */
import {r53Sha,r53Digest} from "./catalogue-production-plan";

export function classifyPrivateRecovery(liveSha:string,beforeSha:string,receiptAfterSha?:string){
 if(!r53Sha.safeParse(liveSha).success||!r53Sha.safeParse(beforeSha).success||receiptAfterSha!==undefined&&!r53Sha.safeParse(receiptAfterSha).success)throw Error("Invalid private recovery fingerprint.");
 if(liveSha===beforeSha)return "before" as const;
 if(receiptAfterSha!==undefined&&liveSha===receiptAfterSha)return "after" as const;
 return "stale" as const;
}
export function assertPrivateRecoveryNonce(nonce:string,expected:string){
 if(!r53Sha.safeParse(nonce).success||!r53Sha.safeParse(expected).success||r53Digest(Buffer.from(nonce))!==expected)throw Error("Exact private rollback nonce required.");
}
