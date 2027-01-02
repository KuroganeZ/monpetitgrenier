/** Private R53 operator. No API route. Run only on an isolated local operator.
 * Arguments: inspect <batchRoot> <batchFile> <packages>, prepare <batchRoot>
 * <batchFile> <packages> <backupRoot> <run>, apply <run> <planSha> <nonce>,
 * rollback <run> <planSha> <afterSha> <nonce>. Protect the JSON receipt.
 */
import {db} from "@/lib/db";
import {inspectR53,prepareR53,applyR53,rollbackR53} from "@/server/catalogue-production-import";

async function main(){
  const [action,...a]=process.argv.slice(2);
  if(action==="inspect"&&a.length===3)return inspectR53(a[0],a[1],a[2]);
  if(action==="prepare"&&a.length===5)return prepareR53(a[0],a[1],a[2],a[3],a[4]);
  if(action==="apply"&&a.length===3)return applyR53(a[0],a[1],a[2]);
  if(action==="rollback"&&a.length===4)return rollbackR53(a[0],a[1],a[2],a[3]);
  throw Error("Invalid private R53 action or exact argument count.");
}
main().then(result=>console.log(JSON.stringify(result))).catch(error=>{
  console.error(error instanceof Error?error.message:"R53 failed");process.exitCode=1;
}).finally(()=>db.$disconnect());
