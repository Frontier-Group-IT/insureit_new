import type {vehicleFamily as FamilyResolver,familyKey as FamilyNormalizer} from "./vehicle-image-family";
import type {CatalogItem} from "./vehicle-image-catalog";
export type ImageMapping={id:string;manufacturer_id:string;model_key:string;variant_key:string|null;model_year:number|null;version:string;is_active:boolean};
export type RegisterRow={key:string;manufacturerId:string;make:string;model:string;count:number;uploadable:boolean;mappings:ImageMapping[];preview:ImageMapping|null;reviewReason?:string;status:"uploaded"|"pending"|"review"};
export function buildVehicleImageRegister(models:CatalogItem[],mappings:ImageMapping[],names:Record<string,string>,vehicleFamily:typeof FamilyResolver,familyKey:typeof FamilyNormalizer){
 const key=(id:string,model:string)=>JSON.stringify([id,model]);
 const rows=new Map<string,RegisterRow>();
 for(const m of models){const family=vehicleFamily(m.model,m.make);const model=family?.model??m.model;const k=key(m.manufacturerId,model);const existing=rows.get(k);if(existing){existing.count+=m.count;continue;}rows.set(k,{key:k,manufacturerId:m.manufacturerId,make:m.make,model,count:m.count,uploadable:true,mappings:[],preview:null,status:"pending"});}
 // Historical mappings establish model identity only. Inactive images never enter the active image list.
 for(const mapping of mappings){const make=names[mapping.manufacturer_id];const scopedFamily=make?vehicleFamily(mapping.model_key,make):null;const family=scopedFamily??vehicleFamily(mapping.model_key);const candidate=family?rows.get(key(mapping.manufacturer_id,family.model)):undefined;
 const canonical=candidate?.model??scopedFamily?.model??mapping.model_key;
 const k=key(mapping.manufacturer_id,canonical);
 let row=rows.get(k);if(!row){row={key:k,manufacturerId:mapping.manufacturer_id,make:names[mapping.manufacturer_id]??"Unknown make",model:canonical,count:0,uploadable:Boolean(make),mappings:[],preview:null,status:"pending"};rows.set(k,row);}if(mapping.is_active)row.mappings.push(mapping);
 }
 for(const row of rows.values()){
 const general=row.mappings.filter(m=>!m.variant_key&&m.model_year==null);
 const exact=general.filter(m=>familyKey(m.model_key)===familyKey(row.model));
 const candidates=exact.length?exact:general;
 // A variant-only Chetak image is not sufficient coverage for the full family.
 row.preview=row.make==="Bajaj"&&row.model==="chetak"
  ? exact.length===1?exact[0]:null
  : candidates.length===1?candidates[0]:null;
 row.status=row.preview?"uploaded":row.mappings.length?"review":"pending";
 if(row.status==="review")row.reviewReason=general.length===0?"Only variant/year-specific images":row.make==="Bajaj"&&row.model==="chetak"&&exact.length===0?"Common Chetak image missing":"Multiple competing images; upload a replacement for this model";
 }
 return [...rows.values()].sort((a,b)=>(a.make+" "+a.model).localeCompare(b.make+" "+b.model,"en",{numeric:true,sensitivity:"base"}));
}
