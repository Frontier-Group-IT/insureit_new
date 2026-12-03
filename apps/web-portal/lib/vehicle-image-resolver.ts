import { normalizeVehicleImageKey as key } from "./vehicle-image-match";
import { vehicleFamily } from "./vehicle-image-family";

type Manufacturer = { id:string; name:string; display_name:string|null };
type Alias = { manufacturer_id:string; alias:string };
type Brand = { manufacturer_id:string; brand_name:string; is_primary?:boolean };
type Identity = { make:string|null; model:string|null; vehicle_type?:string|null };

export function buildVehicleImageResolver(manufacturers:readonly Manufacturer[],aliases:readonly Alias[],brands:readonly Brand[]){
 const display=new Map<string,string>();
 const names=new Map<string,Set<string>>();
 const brandLabels=new Map<string,Map<string,string>>();
 const add=(name:string|null,id:string)=>{const k=key(name);if(!k||!display.has(id))return;const ids=names.get(k)??new Set<string>();ids.add(id);names.set(k,ids);};
 for(const m of manufacturers){display.set(m.id,m.display_name||m.name);add(m.name,m.id);add(m.display_name,m.id);}
 for(const a of aliases)add(a.alias,a.manufacturer_id);
 for(const b of brands){
  add(b.brand_name,b.manufacturer_id);
  const byName=brandLabels.get(b.manufacturer_id)??new Map<string,string>();
  byName.set(key(b.brand_name),b.brand_name);
  brandLabels.set(b.manufacturer_id,byName);
 }
 // Canonicalize only approved same-brand synonyms. Never collapse distinct brands
 // (Audi, Skoda and Volkswagen) merely because they share a legal company.
 const synonyms:Record<string,string>={
  "maruti":"maruti suzuki",
  "mercedes":"mercedes-benz",
  "cat":"caterpillar",
  "bharat benz":"bharatbenz",
 };
 const preferredBrand=(id:string,raw:string|null)=>{
  const brandMap=brandLabels.get(id);
  if(!brandMap)return null;
  const current=key(raw);
  const canonical=synonyms[current]??current;
  const direct=brandMap.get(canonical);
  if(direct)return direct;
  // A single-brand manufacturer's own legal name is not a second brand.
  return brandMap.size===1?[...brandMap.values()][0]:null;
 };
 const unique=(name:string)=>{const ids=names.get(key(name));return ids?.size===1?[...ids][0]:null;};
 const manufacturerId=(name:string|null,type?:string|null)=>{
  const k=key(name),ids=names.get(k),t=key(type);
  if(!ids?.size)return null;
  if(k==="honda"&&ids.size>1){
   const target=t==="twp"?"Honda Motorcycle & Scooter India":t==="pcp"||t==="pcv"?"Honda Cars India":null;
   const id=target?unique(target):null;return id&&ids.has(id)?id:null;
  }
  if(k==="tata"||k==="tata motors"){
   const target=t==="pcp"?"Tata Motors Passenger Vehicles":["gcv","pcv","misd"].includes(t)?"Tata Motors":null;
   const id=target?unique(target):null;
   if(id&&(ids.has(id)||k==="tata motors"&&ids.size===1&&t==="pcp"))return id;
   if(ids.size>1)return null;
  }
  return ids.size===1?[...ids][0]:null;
 };
 const resolve=(v:Identity)=>{
  const id=manufacturerId(v.make,v.vehicle_type),model=key(v.model);
  if(!id||!model)return null;
  const family=vehicleFamily(v.model,v.make)??vehicleFamily(v.model,display.get(id));
  const familyId=family?manufacturerId(family.make,v.vehicle_type):null;
  // Preserve original make; a contradictory family must not redirect to another manufacturer.
  const verifiedFamily=family&&familyId===id?family:null;
  // One legal manufacturer may own Audi, Skoda and Volkswagen. Keep the exact
  // observed consumer brand instead of relabeling all its models with the parent.
  // A legal-company string is not evidence of a particular child brand.
  const observedBrand=preferredBrand(id,v.make);
  return {manufacturerId:id,make:verifiedFamily?.make??observedBrand??display.get(id)??v.make??"",model:verifiedFamily?.model??model,family:verifiedFamily};
 };
 return {display,manufacturerId,resolve};
}
