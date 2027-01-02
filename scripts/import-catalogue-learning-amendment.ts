/** Separate private learning amendment CLI. Never activate catalogue authority. */
import {db} from "@/lib/db";
import {inspectLearningAmendment,prepareLearningAmendment,applyLearningAmendment,rollbackLearningAmendment,inspectLearningRecovery} from "@/server/catalogue-learning-amendment";
async function main(){
 const [action,...a]=process.argv.slice(2);
 if(action==="inspect"&&a.length===3)return inspectLearningAmendment(a[0],a[1],a[2]);
 if(action==="prepare"&&a.length===5)return prepareLearningAmendment(a[0],a[1],a[2],a[3],a[4]);
 if(action==="apply"&&a.length===3)return applyLearningAmendment(a[0],a[1],a[2]);
 if(action==="recover"&&a.length===2)return inspectLearningRecovery(a[0],a[1]);
 if(action==="rollback"&&a.length===4)return rollbackLearningAmendment(a[0],a[1],a[2],a[3]);
 throw Error("Invalid private learning amendment action or exact argument count.");
}
main().then(result=>console.log(JSON.stringify(result))).catch(error=>{
 console.error(error instanceof Error?error.message:"R54 learning failed");process.exitCode=1;
}).finally(()=>db.$disconnect());
