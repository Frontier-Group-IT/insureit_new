// One policy record, multiple immutable searchable versions.
export type PolicySearchVersion={id:string;policyNumber:string;fields:string[];identifiers:string[]};
export type VersionSearchResult={version:PolicySearchVersion|null;score:number};
const normalize=(s:string)=>s.trim().toLowerCase();
const identifier=(s:string)=>s.toUpperCase().replace(/[^A-Z0-9]/g,"");
function score(query:string,fields:string[],identifiers:string[]){
 const q=normalize(query),n=identifier(q);
 if(!q)return 0;
 if(n&&identifiers.some(v=>identifier(v)===n))return 4;
 if(fields.some(v=>normalize(v)===q))return 3;
 if(n.length>=3&&identifiers.some(v=>identifier(v).includes(n)))return 2;
 if(fields.join(" ").toLowerCase().includes(q))return 1;
 return 0;
}
export function matchPolicyVersion(query:string,currentFields:string[],currentIdentifiers:string[],history:PolicySearchVersion[]=[]):VersionSearchResult{
 if(!query.trim())return {version:null,score:1};
 let best:VersionSearchResult={version:null,score:score(query,currentFields,currentIdentifiers)};
 // Newest prior version wins equal historical matches; current wins any equal score.
 for(const version of history){
   const rank=score(query,version.fields,version.identifiers);
   if(rank>best.score)best={version,score:rank};
 }
 return best;
}
export function policyVersionHref(id:string,version:PolicySearchVersion|null|undefined,currentEdit=false){
 const base=`/policies/${encodeURIComponent(id)}`;
 return version?`${base}?history=${encodeURIComponent(version.id)}`:currentEdit?`${base}/edit`:base;
}
