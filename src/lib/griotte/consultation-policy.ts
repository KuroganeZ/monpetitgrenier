// Reviewed routing metadata only. No rule text, no duplicate library.
// Closed tranche intentionally avoids unclear references and cross-scope article links.
export const tranche={
 "tour-de-jeu":["structure-du-tour"],
 "actions-communes":["combat"],
 "regles-dor":["regles-dor","pieces-et-limites","informations-et-accords"],
 "marquise":["marquise-mise-en-place"],
 "canopee":["canopee-mise-en-place","canopee-aurore-crepuscule","canopee-decret-et-crise","canopee-dirigeants"],
 "culte":["culte-mise-en-place","culte-aurore","culte-jour-crepuscule"]
} as const;
export type Theme=keyof typeof tranche;
export const factions={marquise:"base",canopee:"base",culte:"riviere"} as const;
export type FactKey="profil"|"joueurs"|"mode"|"palier"|"setup-method"|`module:${string}`|`faction:${string}`|`card:${string}`;
export type Value=boolean|number|string;
export type Declared=Partial<Record<FactKey,Value>>;
export type Dependency={key:FactKey;values:readonly Value[]};
export type Gate={state:"compatible"|"inconnu"|"incompatible";missing:FactKey[]};
// If a required fact is unknown, withhold the reading. An explicit contradiction wins over missing facts.
export function matchDependencies(deps:readonly Dependency[],facts:Declared):Gate{
 const missing:FactKey[]=[];
 let incompatible=false;
 for(const d of deps){
  const v=Object.hasOwn(facts,d.key)?facts[d.key]:undefined;
  if(v===undefined||v==="unknown"){if(!missing.includes(d.key))missing.push(d.key);}
  else if(!d.values.includes(v))incompatible=true;
 }
 return incompatible?{state:"incompatible",missing:[]}:missing.length?{state:"inconnu",missing}:{state:"compatible",missing:[]};
}

export const eclipseTranche={
 bases:["objectif","manche"],
 interaction:["deplacer","passer-reagir","diplomatie"],
 combat:["combat-tirs"],
} as const;

export const eternalTranche={actions:["tour"],sentiers:["placement","rares"],eternels:["reveil"],riviere:["joyaux"],communication:["jetons"]} as const;
