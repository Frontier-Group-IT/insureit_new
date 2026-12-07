import { NextResponse } from "next/server";
import sharp from "sharp";
import { customerArtworkByteCache } from "@/lib/customer-artwork-byte-cache";
import { vehicleArtworkBounds } from "@/lib/vehicle-artwork-bounds";
import { createSupabaseWithAccessToken } from "@/lib/auth";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { resolveCustomerWebScope } from "@/lib/customer-web-data";
import { createCustomerServerSupabaseClient } from "@/lib/auth-server";
import { loadVehicleImageCatalog } from "@/lib/vehicle-image-catalog";
import { resolveVehicleImage } from "@/lib/vehicle-image-match";
import { resolveFamilyArtwork } from "@/lib/vehicle-image-family";
export const dynamic="force-dynamic";
const missing=()=>new NextResponse(null,{status:404,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
 const params=new URL(request.url).searchParams,accountId=params.get("account"),vehicleId=params.get("vehicle");
 if(!accountId||!vehicleId)return missing();
 const authorization=request.headers.get("authorization");
 let supabase;
 if(authorization!==null){
  const token=/^Bearer\s+(\S+)$/i.exec(authorization)?.[1];
  if(!token)return missing();
  const auth=await getAuthenticatedProfile(token);
  if(!auth.user||!auth.profile?.is_active||auth.profile.role!=="customer")return missing();
  supabase=createSupabaseWithAccessToken(token);
  const contexts=await supabase.rpc("get_accessible_customer_contexts");
  if(contexts.error||!Array.isArray(contexts.data)||!contexts.data.some((row:{customer_id:string})=>row.customer_id===accountId))return missing();
 }else{
  await resolveCustomerWebScope(accountId);
  supabase=await createCustomerServerSupabaseClient();
 }
 const scoped=await supabase.from("vehicles").select("make,model,year,vehicle_type").eq("customer_id",accountId).eq("id",vehicleId).maybeSingle();
 const vehicle=scoped.error?null:scoped.data;
 if(!vehicle||!vehicle.model)return missing();
 try{
 const {admin,resolve}=await loadVehicleImageCatalog();
 const identity=resolve(vehicle);
 if(!identity)return missing();
 const {manufacturerId:id,family}=identity;
 const {data,error}=await admin.from("vehicle_image_master").select("manufacturer_id,model_key,variant_key,model_year,is_active,storage_path").eq("manufacturer_id",id).eq("is_active",true).order("id").limit(1000);
 if(!family&&data?.length===1000)return missing();
 if(error)return missing();
 if(data?.length===1000)return missing();
 const familyPath=family?resolveFamilyArtwork(vehicle.model,(data??[]).map(r=>({model:r.model_key,variant:r.variant_key,year:r.model_year,active:r.is_active,path:r.storage_path})),family.make):null;
 const path=family?familyPath:resolveVehicleImage({manufacturerId:id,model:vehicle.model,year:vehicle.year},(data??[]).map(r=>({manufacturerId:r.manufacturer_id,model:r.model_key,variant:r.variant_key,year:r.model_year,active:r.is_active,path:r.storage_path})));
 if(!path)return missing();
 const fit=params.get("fit")==="thumb"?"thumb-384-v1":params.get("fit")==="hero"?"fitted":"original";
 const cachedOutput=await customerArtworkByteCache.get(path,fit,async()=>{
 const object=await admin.storage.from("vehicle-images").download(path);if(object.error||!object.data)return null;
 const original=await object.data.arrayBuffer();
 let output: ArrayBuffer=original;
 if(params.get("fit")==="hero"||params.get("fit")==="thumb"){
  try{
   const input=Buffer.from(original);
   const decoder=sharp(input,{limitInputPixels:1080000,failOn:"error"});
   const metadata=await decoder.metadata();
   if(metadata.format==="webp"&&(metadata.pages??1)===1&&metadata.width&&metadata.height){
    const sample=await decoder.clone().resize({width:512,height:512,fit:"inside",withoutEnlargement:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const bounds=vehicleArtworkBounds(new Uint8ClampedArray(sample.data),sample.info.width,sample.info.height);
    if(bounds){
     const sx=metadata.width/sample.info.width,sy=metadata.height/sample.info.height;
     const left=Math.floor(bounds.left*sx),top=Math.floor(bounds.top*sy);
     const right=Math.min(metadata.width,Math.ceil((bounds.left+bounds.width)*sx)),bottom=Math.min(metadata.height,Math.ceil((bounds.top+bounds.height)*sy));
     const fitted=await decoder.clone().extract({left,top,width:right-left,height:bottom-top}).webp({quality:90}).toBuffer();
     output=Uint8Array.from(fitted).buffer;
    }
   }
  }catch{ /* Keep the original if safe boundary fitting is unavailable. */ }
 }
 if(fit==="thumb-384-v1"){
  try{
   const thumbnail=await sharp(Buffer.from(output),{limitInputPixels:1080000,failOn:"error"}).resize({width:384,height:384,fit:"inside",withoutEnlargement:true}).webp({quality:82}).toBuffer();
   if(thumbnail.byteLength<output.byteLength)output=Uint8Array.from(thumbnail).buffer;
  }catch{ /* Preserve original artwork when thumbnail encoding fails. */ }
 }
 return output;
 });
 if(!cachedOutput)return missing();
 return new NextResponse(cachedOutput,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return missing();}
}
