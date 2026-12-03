import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/master-data-server";
import { getAccessibleCustomerIds } from "@/lib/employee-access-scope";
import { isAppRole } from "@/lib/roles";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";

export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
type Vehicle={id:string;make:string|null;model:string|null;vehicle_type:string|null};
type Row={id:string;customer_id:string;vehicles:Vehicle|null};
export async function POST(request:Request){
 const profile=await requireCapability("view_policies");
 if(!profile||!isAppRole(profile.role)||request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({}, {status:403,headers});
 let body:unknown;
 try{const raw=await request.text();if(raw.length>4096)return NextResponse.json({}, {status:413,headers});body=JSON.parse(raw);}catch{return NextResponse.json({}, {status:400,headers});}
 if(!Array.isArray(body)||body.length>20||body.some(id=>typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))return NextResponse.json({}, {status:400,headers});
 const ids=[...new Set<string>(body)];
 if(!ids.length)return NextResponse.json({}, {headers});
 const accessibleCustomerIds=await getAccessibleCustomerIds(profile.id,profile.role,"view_policies");
 if(accessibleCustomerIds!==null&&!accessibleCustomerIds.length)return NextResponse.json({}, {headers});
 const admin=createSupabaseAdminClient();
 let query=admin.from("external_policies").select("id,customer_id,customers!inner(contact_name),vehicles(id,make,model,vehicle_type)").in("id",ids);
 if(accessibleCustomerIds!==null)query=query.in("customer_id",accessibleCustomerIds);
 const {data,error}=await query.returns<Row[]>();
 if(error)return NextResponse.json({}, {status:503,headers});
 const allowed=accessibleCustomerIds===null?null:new Set(accessibleCustomerIds);
 const rows=(data??[]).filter(row=>row.vehicles&&(allowed===null||allowed.has(row.customer_id)));
 const unique=new Map<string,Vehicle>();
 const key=(v:Vehicle)=>JSON.stringify([v.make,v.model,v.vehicle_type]);
 for(const row of rows){const v=row.vehicles!;if(!unique.has(key(v)))unique.set(key(v),v);}
 const artwork=await loadCustomerHomeArtwork([...unique.values()]);
 const result:Record<string,string>={};
 for(const row of rows){const v=unique.get(key(row.vehicles!));if(v&&artwork[v.id])result[row.id]=artwork[v.id];}
 return NextResponse.json(result,{headers});
}
