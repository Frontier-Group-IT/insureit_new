import "server-only";
import { loadVehicleImageCatalog } from "@/lib/vehicle-image-catalog";
import { normalizeVehicleImageKey } from "@/lib/vehicle-image-match";
import { resolveFamilyArtwork } from "@/lib/vehicle-image-family";

// Called only with vehicles already returned by the account-scoped customer loader.
// Read only active general artwork, never customer records using the service role.
export async function loadCustomerHomeArtwork(vehicles: readonly {id:string;make:string|null;model:string|null;vehicle_type?:string|null}[]):Promise<Record<string,string>> {
 const result:Record<string,string>={};
 if(!vehicles.length)return result;
 try {
  const {admin,resolve}=await loadVehicleImageCatalog();
  const identities=vehicles.flatMap(v=>{
   const identity=resolve(v);
   if(!identity)return [];
   return [{id:v.id,manufacturer:identity.manufacturerId,model:identity.model,sourceModel:v.model,family:identity.family,make:v.make}];
  });
  const ids=[...new Set(identities.map(v=>v.manufacturer))];
  if(!ids.length)return result;
  const mappings:{manufacturer_id:string;model_key:string;storage_path:string}[]=[];
  for(let offset=0;;offset+=500){
   const {data,error}=await admin.from("vehicle_image_master").select("manufacturer_id,model_key,storage_path").in("manufacturer_id",ids).eq("is_active",true).is("variant_key",null).is("model_year",null).order("id").range(offset,offset+499);
   if(error)return result;
   mappings.push(...(data??[]));
   if(!data||data.length<500)break;
  }
  await Promise.all(identities.map(async v=>{
   const scoped=mappings.filter(m=>m.manufacturer_id===v.manufacturer);
   const canonical=v.family?.model??v.model;
   const exact=scoped.filter(m=>normalizeVehicleImageKey(m.model_key)===canonical);
   const familyMappings=scoped.map(m=>({model:m.model_key,active:true,path:m.storage_path}));
   const path=v.family?.make==="Bajaj"&&v.family.model==="chetak"
    ? resolveFamilyArtwork(v.sourceModel??v.model,familyMappings,v.family?.make)
    : exact.length===1?exact[0].storage_path:exact.length===0&&v.family?resolveFamilyArtwork(v.sourceModel??v.model,familyMappings,v.family?.make):null;
   if(!path||!path.startsWith(v.manufacturer+"/"))return;
   const parts=path.split("/");
   const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
   if(parts.length!==2||!uuid.test(parts[0])||!parts[1].endsWith(".webp")||!uuid.test(parts[1].slice(0,-5)))return;
   const {data,error}=await admin.storage.from("vehicle-images").createSignedUrl(path,300);
   if(!error&&data?.signedUrl)result[v.id]=data.signedUrl;
  }));
 }catch { // Artwork must not make the customer homepage unavailable.
  return result;
 }
 return result;
}
