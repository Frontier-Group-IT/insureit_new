import type {vehicleFamily as FamilyResolver,familyKey as FamilyNormalizer} from "./vehicle-image-family";
import type {CatalogItem} from "./vehicle-image-catalog";
export type ImageMapping={id:string;manufacturer_id:string;model_key:string;variant_key:string|null;model_year:number|null;version:string;is_active:boolean};
export type RegisterRow={key:string;manufacturerId:string;make:string;model:string;count:number;uploadable:boolean;mappings:ImageMapping[];preview:ImageMapping|null;reviewReason?:string;status:"uploaded"|"pending"|"review"};
export function buildVehicleImageRegister(models:CatalogItem[],mappings:ImageMapping[],names:Record<string,string>,vehicleFamily:typeof FamilyResolver,familyKey:typeof FamilyNormalizer){
 // A legal manufacturer can own several brands. Do not merge identically named
 // models across brands just because their manufacturer_id is the same.
 const key=(id:string,make:string,model:string)=>JSON.stringify([id,make,model]);
 const rows=new Map<string,RegisterRow>();
 for(const m of models){
  const family=vehicleFamily(m.model,m.make);
  const model=family?.model??m.model;
  const k=key(m.manufacturerId,m.make,model);
  const existing=rows.get(k);
  if(existing){existing.count+=m.count;continue;}
  rows.set(k,{key:k,manufacturerId:m.manufacturerId,make:m.make,model,count:m.count,uploadable:true,mappings:[],preview:null,status:"pending"});
 }
 // Map historical images only where the observed brand/model pair has one
 // unambiguous target. Ambiguous mappings remain locked for manual review.
 for(const mapping of mappings){
  const matching=[...rows.values()].filter(row=>
   row.manufacturerId===mapping.manufacturer_id &&
   (familyKey(row.model)===familyKey(mapping.model_key) ||
    (vehicleFamily(mapping.model_key,row.make)??vehicleFamily(mapping.model_key))?.model===row.model)
  );
  const candidate=matching.length===1?matching[0]:null;
  const make=candidate?.make??names[mapping.manufacturer_id]??"Unknown make";
  // Preserve established manufacturer-scoped canonical families for historical
  // images even when there are no currently observed vehicles for that model.
  const legacyFamily=candidate?null:vehicleFamily(mapping.model_key,make);
  const model=candidate?.model??legacyFamily?.model??mapping.model_key;
  const k=key(mapping.manufacturer_id,make,model);
  let row=rows.get(k);
  if(!row){
   row={key:k,manufacturerId:mapping.manufacturer_id,make,model,count:0,
    uploadable:Boolean(names[mapping.manufacturer_id])&&Boolean(legacyFamily),mappings:[],preview:null,status:"pending"};
   rows.set(k,row);
  }
  if(mapping.is_active)row.mappings.push(mapping);
  if(matching.length>1)row.reviewReason="Model is shared by multiple brands; verify mapping";
 }
 for(const row of rows.values()){
  const general=row.mappings.filter(m=>!m.variant_key&&m.model_year==null);
  const exact=general.filter(m=>familyKey(m.model_key)===familyKey(row.model));
  const candidates=exact.length?exact:general;
  row.preview=row.reviewReason?null:row.make==="Bajaj"&&row.model==="chetak"
   ? exact.length===1?exact[0]:null
   : candidates.length===1?candidates[0]:null;
  row.status=row.reviewReason?"review":row.preview?"uploaded":row.mappings.length?"review":"pending";
  if(row.status==="review"&&!row.reviewReason)
   row.reviewReason=general.length===0?"Only variant/year-specific images":
    row.make==="Bajaj"&&row.model==="chetak"&&exact.length===0?"Common Chetak image missing":
    "Multiple competing images; upload a replacement for this model";
 }
 return [...rows.values()].sort((a,b)=>(a.make+" "+a.model).localeCompare(b.make+" "+b.model,"en",{numeric:true,sensitivity:"base"}));
}
