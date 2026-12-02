import {NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {requireCapability} from "@/lib/master-data-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {loadObservedVehicleModels,loadVehicleImageCatalog} from "@/lib/vehicle-image-catalog";
import {buildVehicleImageRegister,type ImageMapping} from "@/lib/vehicle-image-register";
import {vehicleFamily,familyKey} from "@/lib/vehicle-image-family";
export const runtime="nodejs";
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function POST(request:Request){
 const profile=await requireCapability("manage_master_data","edit");
 if(request.headers.get("origin")!==new URL(request.url).origin)return fail("Invalid origin",403);
 if(Number(request.headers.get("content-length")||0)>2048)return fail("Invalid request",413);
 let body;try{body=await request.json();}catch{return fail("Invalid request");}
 if(!body||typeof body.id!=="string"||!uuid.test(body.id)||typeof body.version!=="string"||!uuid.test(body.version)||typeof body.manufacturerId!=="string"||!uuid.test(body.manufacturerId)||typeof body.model!=="string"||!body.model||body.model.length>240)return fail("Invalid mapping");
 const admin=createSupabaseAdminClient();
 const [catalog,master]=await Promise.all([loadObservedVehicleModels(),loadVehicleImageCatalog()]);
 const mappings:ImageMapping[]=[];
 for(let offset=0;;offset+=500){
  const result=await admin.from("vehicle_image_master").select("id,manufacturer_id,model_key,variant_key,model_year,is_active,version").eq("manufacturer_id",body.manufacturerId).eq("is_active",true).order("id").range(offset,offset+499);
  if(result.error)return fail("Unable to verify mappings",503);
  mappings.push(...(result.data??[]));if((result.data??[]).length<500)break;
 }
 const rows=buildVehicleImageRegister(catalog.models.filter(m=>m.manufacturerId===body.manufacturerId),mappings,Object.fromEntries(master.display),vehicleFamily,familyKey);
 const row=rows.find(r=>r.manufacturerId===body.manufacturerId&&r.model===body.model);
 if(!row||!row.uploadable||row.status!=="review"||!row.mappings.some(m=>m.id===body.id&&m.version===body.version))return fail("Mapping changed or is not eligible. Refresh and retry.",409);
 const source=await admin.from("vehicle_image_master").select("storage_path,content_hash,image_width,image_height,file_size,model_key,variant_key,model_year").eq("id",body.id).eq("version",body.version).eq("manufacturer_id",body.manufacturerId).eq("is_active",true).maybeSingle();
 if(source.error||!source.data)return fail("Source image changed. Refresh and retry.",409);
 // Explicit selection creates a new canonical mapping, never modifies the selected legacy record.
 const existing=await admin.from("vehicle_image_master").select("id").eq("manufacturer_id",body.manufacturerId).eq("model_key",row.model).is("variant_key",null).is("model_year",null).eq("is_active",true).maybeSingle();
 if(existing.error||existing.data)return fail("A default image already exists or could not be verified. Refresh.",409);
 const {storage_path,content_hash,image_width,image_height,file_size}=source.data;
 if(typeof storage_path!=="string"||!storage_path.startsWith(body.manufacturerId+"/")||!uuid.test(storage_path.split("/")[1]?.replace(/\\.webp$/,"")??"")||!storage_path.endsWith(".webp")||storage_path.split("/").length!==2)return fail("Invalid stored image path");
 const object=await admin.storage.from("vehicle-images").download(storage_path);
 if(object.error||!object.data||object.data.size!==file_size)return fail("Stored image is unavailable or has changed",409);
 const id=randomUUID(),path=body.manufacturerId+"/"+id+".webp";
 const uploaded=await admin.storage.from("vehicle-images").upload(path,object.data,{contentType:"image/webp",upsert:false});
 if(uploaded.error)return fail("Unable to copy stored image",503);
 const saved=await admin.from("vehicle_image_master").insert({id,manufacturer_id:body.manufacturerId,model_key:row.model,variant_key:null,model_year:null,storage_path:path,content_hash,image_width,image_height,file_size,version:randomUUID(),created_by:profile.id,updated_by:profile.id,updated_at:new Date().toISOString(),is_active:true}).select("id").single();
 if(saved.error||!saved.data)return fail("Default mapping could not be confirmed. Refresh before retrying.",409);
 return NextResponse.json({id:saved.data.id},{status:201});
}
