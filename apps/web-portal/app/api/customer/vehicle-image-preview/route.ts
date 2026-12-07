import { NextResponse } from "next/server";
import sharp from "sharp";
import { customerArtworkByteCache } from "@/lib/customer-artwork-byte-cache";
import { vehicleArtworkBounds } from "@/lib/vehicle-artwork-bounds";
import { createSupabaseWithAccessToken } from "@/lib/auth";
import { getAuthenticatedProfile } from "@/lib/auth-server";
import { loadVehicleImageCatalog } from "@/lib/vehicle-image-catalog";
import { resolveVehicleImage } from "@/lib/vehicle-image-match";
import { resolveFamilyArtwork } from "@/lib/vehicle-image-family";
export const dynamic = "force-dynamic";
const missing = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
// Catalog artwork only: no registration numbers, owner records, storage paths or RC provider calls.
export async function GET(request: Request) {
 const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
 if (!token) return missing();
 const auth = await getAuthenticatedProfile(token);
 if (!auth.user || !auth.profile?.is_active || auth.profile.role !== "customer") return missing();
 const params = new URL(request.url).searchParams;
 const account = params.get("account") ?? "";
 const make = (params.get("make") ?? "").trim();
 const model = (params.get("model") ?? "").trim();
 const type = (params.get("type") ?? "").trim();
 const rawYear = params.get("year") ?? "";
 const year = rawYear ? Number(rawYear) : null;
 if (!/^[0-9a-f-]{36}$/i.test(account) || !make || !model || make.length > 120 || model.length > 180 || type.length > 12 || (year !== null && (!Number.isInteger(year) || year < 1950 || year > new Date().getFullYear() + 1))) return missing();
 if (type && !["PCP","TWP","GCV","PCV","MISD","CPM"].includes(type)) return missing();
 const supabase = createSupabaseWithAccessToken(token);
 const contexts = await supabase.rpc("get_accessible_customer_contexts");
 if (contexts.error || !Array.isArray(contexts.data) || !contexts.data.some((row:{customer_id:string}) => row.customer_id === account)) return missing();
 const vehicle = { make, model, year, vehicle_type: type };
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
 const fit="fitted";
 const cachedOutput=await customerArtworkByteCache.get(path,fit,async()=>{
 const object=await admin.storage.from("vehicle-images").download(path);if(object.error||!object.data)return null;
 const original=await object.data.arrayBuffer();
 let output: ArrayBuffer=original;
 if(true){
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
 return output;
 });
 if(!cachedOutput)return missing();
 return new NextResponse(cachedOutput,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch{return missing();}
}
