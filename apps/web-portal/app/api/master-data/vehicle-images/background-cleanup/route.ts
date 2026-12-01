import {NextResponse} from "next/server";
import {randomUUID,createHash} from "node:crypto";
import sharp from "sharp";
import {requireCapability} from "@/lib/master-data-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {removeWhiteVehicleBackground} from "@/lib/vehicle-image-background";

export const runtime="nodejs";
const fail=(error:string,status=400)=>NextResponse.json({error},{status});
export async function POST(request:Request){
 const profile=await requireCapability("manage_master_data","edit");
 if(request.headers.get("origin")!==new URL(request.url).origin)return fail("Invalid origin",403);
 if(Number(request.headers.get("content-length")||0)>2048)return fail("Invalid request",413);
 let body:{id?:string;version?:string;mode?:"preview"};
 try{body=await request.json();}catch{return fail("Invalid request");}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 if(!body?.id||!body.version||!uuid.test(body.id)||!uuid.test(body.version)||(body.mode!==undefined&&body.mode!=="preview"))return fail("Invalid mapping");
 const admin=createSupabaseAdminClient();
 const row=await admin.from("vehicle_image_master").select("id,manufacturer_id,storage_path,version").eq("id",body.id).eq("version",body.version).eq("is_active",true).maybeSingle();
 if(row.error)return fail("Unable to read image mapping",503);
 if(!row.data)return fail("Image mapping changed. Refresh before retrying.",409);
 const {manufacturer_id:manufacturerId,storage_path:path}=row.data;
 if(!uuid.test(manufacturerId)||!path.startsWith(manufacturerId+"/")||!uuid.test(path.split("/")[1]?.replace(/\.webp$/,"")??"")||!path.endsWith(".webp")||path.split("/").length!==2)return fail("Unexpected image storage path",400);
 const object=await admin.storage.from("vehicle-images").download(path);
 if(object.error||!object.data)return fail("Unable to read stored image",503);
 const bytes=Buffer.from(await object.data.arrayBuffer());
 if(bytes.length>2097152)return NextResponse.json({status:"skipped",reason:"Stored file too large"});
 let original:{width:number;height:number};let cleaned:{data:Buffer;changed:boolean;reason:string};
 try{
  const image=sharp(bytes,{limitInputPixels:1080000,failOn:"error"}),meta=await image.metadata();
  if(meta.format!=="webp"||(meta.pages??1)!==1)return NextResponse.json({status:"skipped",reason:"Not a single WebP image"});
  original={width:meta.width!,height:meta.height!};
  cleaned=await removeWhiteVehicleBackground(bytes);
 }catch{return NextResponse.json({status:"skipped",reason:"Image could not be processed"});}
 if(!cleaned.changed)return NextResponse.json({status:"skipped",reason:cleaned.reason});
 if(cleaned.data.length>2097152)return NextResponse.json({status:"skipped",reason:"Cleaned image too large"});
 if(body.mode==="preview")return NextResponse.json({status:"preview",reason:cleaned.reason,image:"data:image/webp;base64,"+cleaned.data.toString("base64")},{headers:{"Cache-Control":"no-store"}});
 const newPath=manufacturerId+"/"+randomUUID()+".webp";
 const upload=await admin.storage.from("vehicle-images").upload(newPath,cleaned.data,{contentType:"image/webp",upsert:false});
 if(upload.error)return fail("Unable to store cleaned image",503);
 const updated=await admin.from("vehicle_image_master").update({
  storage_path:newPath,content_hash:createHash("sha256").update(cleaned.data).digest("hex"),
  image_width:original.width,image_height:original.height,file_size:cleaned.data.length,
  version:randomUUID(),updated_by:profile.id,updated_at:new Date().toISOString()
 }).eq("id",body.id).eq("version",body.version).eq("is_active",true).select("id").maybeSingle();
 if(updated.error||!updated.data)return fail("Image mapping changed during cleanup. Refresh before retrying.",409);
 // The previous immutable storage object is intentionally retained for recovery.
 return NextResponse.json({status:"cleaned",id:body.id});
}
