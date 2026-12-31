// Port of H12 Root coalition partner qualification (not a coalition action).
// The closed roster is established explicitly, with a unique clockwise seat
// for EACH participant; seat 1 is the proposer, whose role is separately
// attested. Never count the candidate twice or compare with the proposer.
import { validAnswer, yesNo, undecided, type Fact, type Question, type Result, type Rule } from "./arbiter-contract";

const SOURCE = {
  edition: "La Loi de Root VF, 3 août 2023",
  pages: "8",
  sections: "§ 9.2.8 — Coalition du Vagabond",
  sha256: "3f39e38b241b794c1e19b44506efeb1ed1ec43a3a28d8de01ee517dc1220ac50",
} as const;

type Walk = { kind:"question";question:Question } | { kind:"result";result:Result };
type Read = { kind:"fact"; value:Fact } | Walk;
type Score = { state:"known"; value:number } | {state:"missing"} | {state:"unavailable"};
type ScoreRead = {kind:"score";score:Score} | Walk;

const countQuestion:Question = {
  title:"Nombre de joueurs",
  prompt:"Combien de personnes participent réellement à cette partie, Vagabond compris ?",
  help:"Compte les joueurs humains distincts de cette partie, pas les factions automatiques ni les adversaires présents dans la boîte.",
  input:{type:"integer",min:2,max:6,label:"Nombre de joueurs"},
};
const roleQuestion:Question = {
  title:"Rôle du joueur 1",
  prompt:"Le joueur 1, qui veut proposer la coalition, contrôle-t-il bien le Vagabond ?",
  help:"Le joueur 1 doit être l'auteur de la proposition, et sa faction doit être le Vagabond. Vérifie son plateau de faction.",
  input:yesNo,
};
function rosterQuestion(n:number):Question {
  return {
    title:"Liste complète des joueurs",
    prompt:`Les ${n} joueurs sont-ils tous identifiés, chacun une seule fois ?`,
    help:`Attribue un numéro distinct de 1 à ${n} à chacun, dans le sens horaire. Le numéro 1 désigne celui qui propose la coalition. Garde ces numéros jusqu'à la fin. Si quelqu'un manque, ne confirme pas.`,
    input:yesNo,
  };
}
function candidateQuestion(n:number):Question {
  return {
    title:"Partenaire envisagé",
    prompt:"À quel joueur veut-il proposer la coalition ?",
    help:`Reprends la liste fermée des ${n} joueurs numérotés. Choisis le numéro du joueur voulu, pas celui de sa faction ou de sa figurine. Choisis « Hors de la partie » s'il n'est pas parmi ces joueurs.`,
    input:{type:"choices",choices:[
      ...Array.from({length:n},(_,i)=>({value:i+1,label:i===0?"Joueur 1 — lui-même":`Joueur ${i+1}`})),
      {value:"outside",label:"Hors de la partie"},
    ]},
  };
}
function coalitionQuestion(seat:number):Question {
  return {
    title:`Coalition existante du joueur ${seat}`,
    prompt:`Le joueur ${seat} participe-t-il déjà à une coalition ?`,
    help:"Vérifie si ce joueur fait déjà partie d'une coalition. En cas de doute sur la situation actuelle, indique que tu ne sais pas.",
    input:yesNo,
  };
}
function scoreStateQuestion(seat:number):Question {
  return {
    title:`Score du joueur ${seat}`,
    prompt:"Son score est-il disponible sur la piste de points ?",
    help:"Regarde son marqueur de score. « Score indisponible » signifie qu'il n'a plus de score disponible, et non que tu ignores sa valeur. Si tu ne peux pas t'en assurer, choisis « Je ne sais pas ».",
    input:{type:"choices",choices:[
      {value:"available",label:"Score disponible"},
      {value:"unavailable",label:"Score indisponible sur la piste"},
    ]},
  };
}
function scoreQuestion(seat:number):Question {
  return {
    title:`Points du joueur ${seat}`,
    prompt:`Combien de points de victoire le joueur ${seat} possède-t-il maintenant ?`,
    help:"Lis sa position actuelle sur la piste, sans calculer d'éventuels points futurs. Ne saisis pas 0 par défaut si tu ne connais pas son score.",
    input:{type:"integer",min:0,max:100,label:`Points du joueur ${seat}`},
  };
}
function decision(code:string,message:string,calculation:string):Result {
  return {status:"verdict",code,message,calculation,source:SOURCE};
}
const malformed = () => undecided("Les observations ne correspondent pas au parcours, ou contiennent des données non valides. Reprends la situation.");
const needConfirmation = () => ({status:"not-ready",message:"Confirme d'abord les observations demandées."} as const);

function walk(facts:readonly Fact[]):Walk {
  if (!Array.isArray(facts)) return {kind:"result",result:malformed()};
  let cursor=0;
  const finish=(result:Result):Walk=>({kind:"result",result:cursor===facts.length?result:malformed()});
  const read=(question:Question):Read=>{
    if(cursor===facts.length) return {kind:"question",question};
    const value=facts[cursor++];
    if(!validAnswer(question,value)) return {kind:"result",result:malformed()};
    return {kind:"fact",value};
  };
  const readScore=(seat:number):ScoreRead=>{
    const availability=read(scoreStateQuestion(seat));
    if(availability.kind!=="fact") return availability;
    if(availability.value==="unknown") return {kind:"score",score:{state:"missing"}};
    if(availability.value==="unavailable") return {kind:"score",score:{state:"unavailable"}};
    const raw=read(scoreQuestion(seat));
    if(raw.kind!=="fact") return raw;
    return {kind:"score",score:typeof raw.value==="number"?{state:"known",value:raw.value}:{state:"missing"}};
  };

  const count=read(countQuestion);
  if(count.kind!=="fact") return count;
  if(typeof count.value!=="number") return finish(undecided("Confirme le nombre exact de joueurs réellement présents."));
  const n=count.value;
  const roster=read(rosterQuestion(n));
  if(roster.kind!=="fact") return roster;
  if(roster.value!=="yes") return finish(undecided("Identifie tous les joueurs distincts de cette partie et confirme la liste complète avant de poursuivre."));
  const role=read(roleQuestion);
  if(role.kind!=="fact") return role;
  if(role.value!=="yes") return finish(undecided("Ce parcours ne traite que les coalitions proposées par un Vagabond identifié."));
  const candidate=read(candidateQuestion(n));
  if(candidate.kind!=="fact") return candidate;
  if(typeof candidate.value!=="number") return finish(undecided("Identifie le partenaire comme un joueur de la liste complète de la partie."));
  const seat=candidate.value;
  if(n<4) return finish(decision("too-few","Il faut au moins quatre joueurs pour former cette coalition.",`${n} joueurs confirmés : le minimum est 4.`));
  if(seat===1) return finish(decision("self","Le Vagabond doit choisir un autre joueur.","Le joueur 1 est le Vagabond qui propose la coalition ; il ne peut pas se choisir."));
  const coalition=read(coalitionQuestion(seat));
  if(coalition.kind!=="fact") return coalition;
  if(coalition.value==="yes") return finish(decision("already-coalition","Ce joueur fait déjà partie d'une coalition ; il ne peut pas être choisi.",`Le joueur ${seat} appartient déjà à une coalition.`));

  const target=readScore(seat);
  if(target.kind!=="score") return target;
  if(target.score.state==="unavailable") return finish(undecided("Le score du partenaire envisagé est indisponible sur la piste. La comparaison de ces scores n'est pas couverte par ce parcours."));
  if(target.score.state==="missing") return finish(undecided("Confirme les points actuels du partenaire envisagé."));
  const targetPV=target.score.value;
  const otherScores:Array<{seat:number; score:Score}>=[];
  // Exactly n−2 competitor seats, in a fixed order; the proposer and the
  // candidate are excluded. There is no client-supplied arbitrary identity.
  for(let i=2;i<=n;i++){
    if(i===seat) continue;
    const obs=readScore(i);
    if(obs.kind!=="score") return obs;
    otherScores.push({seat:i,score:obs.score});
  }
  // An attested strictly lower other score suffices to deny eligibility, even
  // if another competitor is unknown/unscored or target coalition is unknown.
  const lower=otherScores
    .flatMap(x=>x.score.state==="known"&&x.score.value<targetPV?[{seat:x.seat,value:x.score.value}]:[])
    .sort((a,b)=>a.value-b.value||a.seat-b.seat)[0];
  if(lower) return finish(decision("lower-witness","Un autre joueur a moins de points que cette cible ; elle ne peut pas être choisie.",`Joueur ${lower.seat} : ${lower.value} PV < joueur ${seat} : ${targetPV} PV.`));
  if(otherScores.some(x=>x.score.state==="unavailable")) return finish(undecided("Au moins un autre joueur a un score indisponible sur la piste. Le parcours ne permet pas de trancher cette comparaison."));
  if(coalition.value!=="no" || otherScores.some(x=>x.score.state!=="known")) return finish(undecided("Confirme la disponibilité du partenaire et tous les points des autres joueurs, sauf ceux du Vagabond."));
  const all=[{seat,value:targetPV},...otherScores.flatMap(x=>x.score.state==="known"?[{seat:x.seat,value:x.score.value}]:[])].sort((a,b)=>a.seat-b.seat);
  // A tie for minimum is sufficient. The proposer is never included.
  const tied=all.some(x=>x.seat!==seat&&x.value===targetPV);
  return finish(decision("eligible","Cette cible est éligible comme partenaire de coalition ; cela ne vérifie pas les autres conditions d'activation de Domination.",`${all.map(x=>`Joueur ${x.seat} : ${x.value} PV`).join(" ; ")}. Le joueur ${seat} est au minimum${tied?" (à égalité)":""} parmi les autres joueurs.`));
}

export const rootRule:Rule = {
  key:"root",
  bggId:237182,
  version:"root-coalition-vf-h14",
  edition:"root-vf-2023",
  editionLabel:"La Loi de Root VF, 3 août 2023",
  name:"Root",
  question:"Le Vagabond peut-il choisir ce joueur comme partenaire de coalition ?",
  description:"Ce parcours vérifie uniquement l'éligibilité du partenaire de coalition selon § 9.2.8. Il ne valide ni l'activation d'une carte Domination ni l'exécution effective de la coalition.",
  closeLabel:"Clôturer la vérification",
  closedTitle:"Vérification clôturée",
  closedMessage:"Cette consultation est clôturée. Aucun effet de jeu n'a été appliqué.",
  next(facts){const step=walk(facts);return step.kind==="question"?step.question:null;},
  evaluate(facts){const step=walk(facts);return step.kind==="question"?needConfirmation():step.result;},
};
