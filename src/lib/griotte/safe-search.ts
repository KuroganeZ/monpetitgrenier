// Search only the already projected text. A single-letter fate marker is
// an exact token, never a prefix of "correspondant", "choisi", etc.
const words=(value:string)=>value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().match(/[\p{L}\p{N}]+/gu)??[];
export function safeSearchMatches(text:string,query:string):boolean{
 const hay=words(text),needles=words(query);
 if(!needles.length)return false;
 return hay.some((_,i)=>needles.every((needle,j)=>{
  const word=hay[i+j],exact=needle.length===1||/^(?:i|ii|iii|iv|v|vi|vii|viii|ix|x|[0-9]+)$/.test(needle);
  return word!==undefined&&(exact?word===needle:word.startsWith(needle));
 }));
}
