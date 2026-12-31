// Port natif H14 de T0 (H12): trois cartes standard, même couleur.
// Le moteur arbitre uniquement une situation attestée, jamais une attribution réelle.
import {
  type Citation, type Fact, type Question, type Result, type Rule,
  undecided, validAnswer, yesNo,
} from "./arbiter-contract";

const SHA = "6591a72ff008710b6136b70d1d311974ba1a16214ad1cbc311860b2a5d1869b6";
const cite = (pages:string, sections:string):Citation => ({
  edition: "Eternal Decks — Livret 1 Règles VF",
  pages, sections, sha256: SHA,
});
const ACTION_JEWEL = cite("10, 13", "Déroulement / Générer un Joyau");
const JEWEL = cite("13", "Générer un Joyau");
const ACTION_RIVER_JEWEL = cite("10, 12–13", "Déroulement / Jouer une carte dans la Rivière / Générer un Joyau");

const COLORS = ["red","blue","green","yellow"] as const;
type Color = typeof COLORS[number];
const NAME: Record<Color,string> = {red:"Rouge",blue:"Bleu",green:"Vert",yellow:"Jaune"};
const printedChoices = [
  ...COLORS.map(c=>({value:`mono-${c}`,label:`Monochrome : ${NAME[c]}`,colors:[c] as Color[]})),
  ...COLORS.flatMap((first,i)=>COLORS.slice(i+1).map(second=>({
    value:`bi-${first}-${second}`,label:`Bicolore : ${NAME[first]} / ${NAME[second]}`,colors:[first,second] as Color[],
  }))),
  {value:"rare",label:"Carte Rare",colors:[] as Color[]},
  {value:"ability",label:"Carte Capacité",colors:[] as Color[]},
];
const binary=(title:string,help:string,prompt?:string):Question=>({title,help,prompt,input:yesNo});
const decision=(code:string,message:string,calculation:string,source:Citation):Result=>({status:"verdict",code,message,calculation,source});

function* flow(): Generator<Question,Result,Fact> {
  const active = yield binary(
    "Joueur actif",
    "Vérifie quel joueur effectuait son tour quand ces cartes ont été jouées. Il doit s’agir de la personne qui réalise la recette.",
    "La personne qui réalise cette recette est-elle bien le joueur actif ?",
  );
  if (active==="unknown") return undecided("Identifie le joueur actif avant de trancher la recette.");
  if (active!=="yes") return decision("wrong-proposer","Seul le joueur actif peut réaliser cette recette.","Le joueur indiqué n’est pas le joueur actif.",ACTION_JEWEL);

  const action = yield binary(
    "Action Générer un Joyau",
    "Vérifie l’action choisie par le joueur actif. Ce parcours n’évalue pas une autre action du tour.",
    "Le joueur actif a-t-il choisi l’action Générer un Joyau ?",
  );
  if (action==="unknown") return undecided("Confirme l’action choisie par le joueur actif.");
  if (action!=="yes") return decision("wrong-action","Cette action n’est pas Générer un Joyau.","L’action indiquée ne correspond pas à cette recette.",ACTION_JEWEL);

  const sequence = yield binary(
    "Trois cartes jouées",
    "Vérifie les trois cartes physiques jouées par le joueur actif, dans cette tentative et dans leur ordre réel. Compte chaque carte une seule fois, même si deux cartes ont le même aspect.",
    "Trois cartes physiques différentes ont-elles effectivement été jouées, dans cet ordre, pour cette tentative ?",
  );
  if (sequence!=="yes") return undecided("Ce parcours couvre seulement une tentative observée avec exactement trois cartes physiques différentes, jouées dans l’ordre réel.");

  const prefix = yield {
    title:"Rivière avant la recette",
    help:"Compte les cartes qui étaient déjà dans la Rivière avant cette tentative, sans compter les trois nouvelles cartes. Une Rivière déjà pleine sort du périmètre de ce parcours.",
    prompt:"Combien de cartes étaient déjà dans la Rivière ?",
    input:{type:"integer",min:0,max:4,label:"Cartes avant la recette"},
  };
  if (typeof prefix!=="number") return undecided("Confirme le nombre de cartes déjà présentes dans la Rivière.");

  const distinct = yield binary(
    "Cartes nouvelles",
    "Compare les trois cartes physiques avec celles qui étaient déjà dans la Rivière. Une carte ne peut pas être comptée deux fois.",
    "Les trois cartes sont-elles toutes différentes des cartes déjà présentes dans la Rivière ?",
  );
  if (distinct!=="yes") return undecided("Impossible de confirmer trois nouvelles cartes distinctes de la Rivière initiale.");

  const colors:Color[] = [];
  for (let i=1;i<=3;i++) {
    const printed = yield {
      title:`Carte ${i} : couleurs imprimées`,
      help:"Regarde la carte physique jouée à cette position. Indique la ou les couleurs imprimées, sans inventer une couleur. Les cartes Rare et Capacité ne sont pas couvertes par ce parcours.",
      prompt:`Quel est le type et quelles sont les couleurs imprimées de la carte ${i} ?`,
      input:{type:"choices",choices:printedChoices.map(({value,label})=>({value,label}))},
    };
    if (printed==="unknown") return undecided("Confirme les couleurs réellement imprimées sur chacune des trois cartes.");
    const card = printedChoices.find(p=>p.value===printed);
    if (!card || card.colors.length===0) return undecided("Les cartes Rare ou Capacité ne sont pas couvertes par ce parcours ; cela ne signifie pas qu’elles sont interdites.");
    if (card.colors.length===1) colors.push(card.colors[0]);
    else {
      const chosen = yield {
        title:`Carte ${i} : couleur retenue`,
        help:"Vérifie la couleur qui a effectivement été choisie lors de la recette. Ne sélectionne pas une nouvelle couleur pour faire correspondre les cartes.",
        prompt:`Quelle couleur imprimée a réellement été retenue pour la carte bicolore ${i} ?`,
        input:{type:"choices",choices:card.colors.map(c=>({value:c,label:NAME[c]}))},
      };
      if (chosen==="unknown") return undecided("La couleur retenue pour la carte bicolore n’est pas confirmée.");
      if (!card.colors.includes(chosen as Color)) return undecided("La couleur retenue n’appartient pas aux couleurs imprimées.");
      colors.push(chosen as Color);
    }
  }

  const sequenceText=colors.map(c=>NAME[c]).join(" + ");
  if (new Set(colors).size!==1) return decision(
    "different-colors",
    "Ces trois cartes ne forment pas la recette de même couleur.",
    sequenceText,
    JEWEL,
  );

  const used = yield binary(
    "Recette déjà utilisée",
    "Vérifie l’état de cette recette de joyau : on ne peut pas réutiliser celle qui a déjà servi.",
    "Cette recette de joyau a-t-elle déjà été utilisée ?",
  );
  if (used==="unknown") return undecided("Vérifie si cette recette de joyau a déjà été utilisée.");
  if (used==="yes") return decision("recipe-already-used","Cette recette de joyau a déjà été utilisée.",sequenceText,JEWEL);

  const present = yield binary(
    "Destinataire dans la partie",
    "Choisis l’Éternel auquel tu souhaites offrir ce joyau et vérifie qu’il fait bien partie de la situation actuelle. Il ne faut pas substituer un autre Éternel pendant les questions suivantes.",
    "As-tu identifié le destinataire, et est-il parmi les Éternels de cette partie ?",
  );
  if (present!=="yes") return undecided("Identifie un destinataire présent parmi les Éternels de cette partie.");

  const awake = yield binary(
    "Destinataire éveillé",
    "Regarde l’état du même Éternel, celui choisi à l’étape précédente. Vérifie s’il est éveillé plutôt qu’endormi.",
    "L’Éternel choisi est-il éveillé ?",
  );
  if (awake==="unknown") return undecided("Confirme si le destinataire est éveillé.");
  if (awake!=="yes") return decision("recipient-ineligible","Le destinataire dort ; il ne peut pas recevoir ce joyau.",sequenceText,JEWEL);

  const hasJewel = yield binary(
    "Joyau du destinataire",
    "Vérifie si le même Éternel possède déjà un joyau.",
    "Le destinataire possède-t-il déjà un joyau ?",
  );
  if (hasJewel==="unknown") return undecided("Confirme si le destinataire possède déjà un joyau.");
  if (hasJewel==="yes") return decision("recipient-ineligible","Le destinataire possède déjà un joyau ; il n’est pas éligible.",sequenceText,JEWEL);

  const total=prefix+3;
  const calculation=`${sequenceText}. Rivière : ${prefix} + 3 = ${total} cartes.`;
  if(total>=5) {
    const rare = yield binary(
      "Carte Rare disponible",
      "La Rivière atteint au moins cinq cartes. Vérifie qu’une carte Rare reste effectivement disponible avant de trancher le cas.",
      "Une carte Rare est-elle disponible ?",
    );
    if (rare==="unknown") return undecided("Confirme la disponibilité d’une carte Rare.");
    if (rare!=="yes") return undecided("Il ne reste plus de carte Rare : ce parcours ne tranche pas l’ordre entre attribution du joyau et défaite.");
    return decision(
      "award-overflow-rare",
      "Le joyau peut être offert à cet Éternel : lever sa Malédiction, prendre une carte Rare et défausser la Rivière.",
      calculation, ACTION_RIVER_JEWEL,
    );
  }
  return decision("award-no-overflow","Le joyau peut être offert à cet Éternel et sa Malédiction levée.",calculation,ACTION_JEWEL);
}

type Analysis = {question:Question;result?:never}|{question?:never;result:Result};
function analyse(facts:readonly Fact[]):Analysis {
  if(!Array.isArray(facts)||facts.length>18) return {result:undecided("Observations non reconnues pour cette recette.")};
  const it=flow();
  let current=it.next();
  for(const fact of facts) {
    if(current.done||!validAnswer(current.value,fact))
      return {result:undecided("Observations incohérentes, supplémentaires ou impossibles pour cette recette.")};
    current=it.next(fact);
  }
  return current.done ? {result:current.value} : {question:current.value};
}

export const eternalRule:Rule = {
  key:"eternal", bggId:424981, edition:"eternal-vf-livret1", version:"eternal-jewel-vf-h14",
  editionLabel:"Eternal Decks — Livret 1 Règles VF",
  name:"Eternal Decks",
  question:"Ces trois cartes permettent-elles de créer un joyau de même couleur ?",
  description:"Recette standard de trois cartes, dans la configuration du Livret 1 VF. Les cartes Rare et Capacité ne sont pas évaluées par ce parcours. L’outil ne modifie ni les joyaux ni la partie.",
  closeLabel:"Clôturer cette vérification",
  closedTitle:"Vérification terminée",
  closedMessage:"Cette consultation est clôturée. Aucun joyau ni événement de partie n’a été enregistré.",
  next:facts=>analyse(facts).question??null,
  evaluate:facts=>{
    const analysis=analyse(facts);
    return analysis.result??{status:"not-ready",message:"Confirme toutes les observations nécessaires avant de demander une réponse."};
  },
};
