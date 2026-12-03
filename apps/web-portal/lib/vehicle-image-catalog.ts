import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { buildVehicleImageResolver } from "@/lib/vehicle-image-resolver";
export type CatalogItem = { manufacturerId: string; make: string; model: string; type: string; count: number; years: number[] };
export async function loadVehicleImageCatalog() {
 const admin=createSupabaseAdminClient();
 const [m,a,b]=await Promise.all([
  admin.from("vehicle_manufacturers").select("id,name,display_name").eq("is_active",true),
  admin.from("vehicle_manufacturer_aliases").select("manufacturer_id,alias").eq("is_active",true),
  admin.from("vehicle_manufacturer_brands").select("manufacturer_id,brand_name,is_primary").eq("is_active",true)
 ]);
 if(m.error||a.error||b.error) throw new Error("Unable to load manufacturer master.");
 return {admin,...buildVehicleImageResolver(m.data??[],a.data??[],b.data??[])};
}
export async function loadObservedVehicleModels(){
 const {admin,resolve}=await loadVehicleImageCatalog();
 const rows=new Map<string,CatalogItem>();let unmatched=0;
 for(let offset=0;;offset+=500){
  const {data,error}=await admin.from("vehicles").select("make,model,vehicle_type,year").order("id").range(offset,offset+499);
  if(error)throw new Error("Unable to load observed vehicle models.");
  for(const v of data??[]){
   const identity=resolve(v);
   if(!identity){unmatched++;continue;}
   const {manufacturerId:id,model,make}=identity;
   const k=JSON.stringify([id,make,model]);
   const old=rows.get(k);
   if(old){old.count++;if(Number.isInteger(v.year)&&!old.years.includes(v.year))old.years.push(v.year);}else rows.set(k,{manufacturerId:id,make,model,type:v.vehicle_type??"",count:1,years:Number.isInteger(v.year)?[v.year]:[]});
  }
  if(!data||data.length<500)break;
 }
 return {models:[...rows.values()].map(m=>({...m,years:m.years.sort((a,b)=>b-a)})).sort((a,b)=>(a.make+" "+a.model).localeCompare(b.make+" "+b.model,"en",{numeric:true,sensitivity:"base"})),unmatched};
}
