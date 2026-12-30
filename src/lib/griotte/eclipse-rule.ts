import { ECLIPSE_BGG, RULE_VERSION, QUESTIONS, SOURCE, requiredSteps, verdict } from "./eclipse-arbiter";
import { yesNo, type Rule } from "./arbiter-contract";
export const eclipseRule: Rule = {
  key:"eclipse", bggId:ECLIPSE_BGG, version:RULE_VERSION, edition:"second-dawn-vf",
  editionLabel:"Eclipse : Second Dawn — livret VF", name:"Eclipse",
  question:"Un dé touche-t-il le vaisseau adverse ?",
  description:"Ce pilote couvre uniquement un duel entre deux joueurs. Il ne modifie aucun score ni aucune partie du journal.",
  closeLabel:"Marquer ce dé comme résolu",closedTitle:"Dé résolu",
  closedMessage:"Ce dé est résolu. Aucun verdict actif ne peut être réutilisé.",
  next(facts) {
    const index=facts.length;
    if(index>=requiredSteps([...facts]))return null;
    const q=QUESTIONS[index];
    if(!q)return null;
    if(index===0)return {...q,input:yesNo,prompt:q.help};
    if(index===1)return {...q,prompt:"Quelle face est visible ?",input:{type:"choices",choices:[1,2,3,4,5,6].map(v=>({value:v,label:v===1?"Blanche (1)":v===6?"Explosion (6)":String(v)}))}};
    return {...q,prompt:"Entre le total indiqué sur les pièces du vaisseau.",input:{type:"integer",min:0,max:100,label:"Total des bonus"}};
  },
  evaluate(facts) {
    // Bridge exact H13 calculation. Source is pinned in the prior oracle.
    const result=verdict({phase:"confirmed",facts:[...facts]});
    return result.status==="verdict"?{...result,source:SOURCE}:result;
  }
};
