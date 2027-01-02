/** Private qualification CLI. The runtime flag is never set by these actions. */
import {db} from "@/lib/db";
import {inspectR54,prepareR54,applyR54,rollbackR54,inspectR54Recovery} from "@/server/catalogue-qualification-import";
async function main(){
 const [action,...a]=process.argv.slice(2);
 if(action==="inspect"&&a.length===3)return inspectR54(a[0],a[1],a[2]);
 if(action==="prepare"&&a.length===5)return prepareR54(a[0],a[1],a[2],a[3],a[4]);
 if(action==="apply"&&a.length===3)return applyR54(a[0],a[1],a[2]);
 if(action==="recover"&&a.length===2)return inspectR54Recovery(a[0],a[1]);
 if(action==="rollback"&&a.length===4)return rollbackR54(a[0],a[1],a[2],a[3]);
 throw Error("Invalid private R54 action or exact argument count.");
}
main().then(result=>console.log(JSON.stringify(result))).catch(error=>{
 console.error(error instanceof Error?error.message:"R54 failed");process.exitCode=1;
}).finally(()=>db.$disconnect());
