import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/master-data-server";
import { getAccessibleCustomerIds } from "@/lib/employee-access-scope";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request){
 const profile=await requireCapability("view_vehicles");
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({}, {status:403,headers});
 let body:unknown;
 try{const raw=await request.text();if(raw.length>4096)return NextResponse.json({}, {status:413,headers});body=JSON.parse(raw);}catch{return NextResponse.json({}, {status:400,headers});}
 if(!Array.isArray(body)||body.length>20||body.some(id=>typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))return NextResponse.json({}, {status:400,headers});
 const ids=[...new Set<string>(body)];
 if(!ids.length)return NextResponse.json({}, {headers});
 const scope=await getAccessibleCustomerIds(profile.id,profile.role,"view_vehicles");
 if(scope!==null&&!scope.length)return NextResponse.json({}, {headers});
 const admin=createSupabaseAdminClient();
 const {data,error}=await admin.from("vehicles").select("id,customer_id,make,model,vehicle_type").in("id",ids);
 if(error)return NextResponse.json({}, {status:503,headers});
 const allowed=scope===null?null:new Set(scope);
 const rows=(data??[]).filter(row=>allowed===null||allowed.has(row.customer_id));
 // Resolve repeated descriptions once; only return keys for authorized requested records.
 const unique=new Map<string,typeof rows[number]>();
 const key=(row:typeof rows[number])=>JSON.stringify([row.make,row.model,row.vehicle_type]);
 for(const row of rows)if(!unique.has(key(row)))unique.set(key(row),row);
 const artwork=await loadCustomerHomeArtwork([...unique.values()]);
 const result:Record<string,string>={};
 for(const row of rows){const representative=unique.get(key(row));if(representative&&artwork[representative.id])result[row.id]=artwork[representative.id];}
 return NextResponse.json(result,{headers});
}
