import {describe,it,expect} from "vitest";
import {rankQualifiedNavigation as rank,type QualifiedNavigationCandidate as Candidate} from "./qualified-navigation";
const candidates:Candidate[]=[
 {id:"a",title:"Station azurée",fragments:["Le vase violet pivote sur le socle argenté. [[cachette|secret lunaire]]"]},
 {id:"b",title:"Pont azuré",fragments:["Le pont reste immobile."]},
 {id:"c",title:"Lampe",fragments:["Le vase violet repose."]},
];
describe("R55 navigation lexicale — jeu fictif exclusivement",()=>{
 it("décompose ponctuation, accents, question et renvoie seulement des IDs",()=>{
  expect(rank("Comment la station, AZUREE ?",candidates)).toEqual(["a"]);
  expect(rank("Le violet vase socle ?",candidates)).toEqual(["a"]);
 });
 it("refuse fragments insuffisants, négations seules, bruit, liens masqués",()=>{
  for(const q of ["comment est-ce que","123","un vase inconnu?","secret lunaire?","cachette?","socle seule","n'importe quelle autre chose"])expect(rank(q,candidates)).toEqual([]);
 });
 it("ne traite jamais une coïncidence lexicale comme un verdict",()=>{
  expect(rank("Station azurée impossible?",candidates)).toEqual(["a"]);
  expect(rank("Station azurée autorisée?",candidates)).toEqual(["a"]);
 });
 it("ambiguïté explicite: deux identifiants, pas de choix arbitraire",()=>{
  expect(rank("azurées?",candidates)).toEqual([]);
  const tie=[{id:"b",title:"Pont azuré",fragments:[]},{id:"a",title:"Pont azuré",fragments:[]}];
  expect(rank("azuré?",tie)).toEqual([]);
  expect(rank("pont azuré?",tie)).toEqual(["a","b"]);
 });
 it("borne requête, volume, doublons, ID invalide",()=>{
  expect(rank("a".repeat(101),candidates)).toEqual([]);
  expect(rank("azurée?",Array.from({length:501},(_,i)=>({id:"a"+i,title:"azurée",fragments:[]})))).toEqual([]);
  expect(rank("azurée?",[...candidates,candidates[0]])).toEqual([]);
  expect(rank("azurée?",[{id:"../bad",title:"azurée",fragments:[]}])).toEqual([]);
  expect(rank("azurée?",[{id:"a",title:"azurée",fragments:["x".repeat(2_000_001)]}])).toEqual([]);
 });
});


describe("R55B questions longues et ambiguïté — données fictives",()=>{
 it("retrouve des mots-clés dans une question conversationnelle de plus de 100 caractères",()=>{
  const question="Bonjour, je voudrais savoir si tu pourrais m’expliquer précisément, s’il te plaît : comment le vase violet et le socle argenté de la station azurée sont concernés ?";
  expect(question.length).toBeGreaterThan(100);
  expect(rank(question,candidates)).toEqual(["a"]);
 });
 it("tolère des flexions plurielles simples avec plusieurs indices, pas de synonyme",()=>{
  expect(rank("Comment les stations azurées et les vases violets ?",candidates)).toEqual(["a"]);
  expect(rank("Objet pourpre inconnu ?",candidates)).toEqual([]);
  expect(rank("azurées?",candidates)).toEqual([]);
  expect(rank("stations station",candidates)).toEqual([]);
 });
 it("refuse les rapprochements insuffisants, la dispersion de mots et une ambiguïté large",()=>{
  expect(rank("Station azurée crocodile avion guitare planète roman pantalon",candidates)).toEqual([]);
  const fragments:Candidate[]=[{id:"dispersion",title:"Table ronde",fragments:["Vase.","Violet.","Socle."]}];
  expect(rank("Vase violet socle ?",fragments)).toEqual([]);
  expect(rank("Vase violet socle ?",[{id:"too-many",title:"Vase violet",fragments:Array(501).fill("")}])).toEqual([]);
  const broad=Array.from({length:3},(_,i)=>({id:"tie-"+i,title:"Pont azuré",fragments:[]}));
  expect(rank("Pont azuré ?",broad)).toEqual([]);
 });
 it("respecte la borne de 400 sans tronquer le texte ni inférer le contexte",()=>{
  const q="Station azurée ?";const full=q+" ".repeat(400-q.length);
  expect(rank(full,candidates)).toEqual(["a"]);
  expect(rank(full+" ",candidates)).toEqual([]);
  expect(rank("Bonjour, merci de m’expliquer la cachette et le secret lunaire ?",candidates)).toEqual([]);
 });
});
