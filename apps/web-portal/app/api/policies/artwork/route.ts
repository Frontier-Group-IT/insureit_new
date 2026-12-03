import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/master-data-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { getLifeTeamPortfolioReadFilter, getAccessiblePolicyRmEmployeeIds, getOperationsHeadDownlinePolicyScope, operationsHeadVisiblePolicyFilter, getSalesExecutivePolicyIds, getAnjanaParsottamPolicyScope, operationsHeadPolicyFilter } from "@/lib/policy-access-scope";
import { loadCustomerHomeArtwork } from "@/lib/customer-home-vehicle-artwork";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function POST(request:Request){
 const profile=await requireCapability("view_policies");
 if(request.headers.get("origin")!==new URL(request.url).origin)return NextResponse.json({}, {status:403,headers});
 let body:unknown;
 try{const raw=await request.text();if(raw.length>4096)return NextResponse.json({}, {status:413,headers});body=JSON.parse(raw);}catch{return NextResponse.json({}, {status:400,headers});}
 if(!Array.isArray(body)||body.length>20||body.some(id=>typeof id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))return NextResponse.json({}, {status:400,headers});
 let ids=[...new Set<string>(body)];
 if(!ids.length)return NextResponse.json({}, {headers});
 const [rm,anjana,portfolio]=await Promise.all([getAccessiblePolicyRmEmployeeIds(profile.id,profile.role,"view_policies"),getAnjanaParsottamPolicyScope(profile.id,profile.role),getLifeTeamPortfolioReadFilter(profile.id,profile.role)]);
 const admin=createSupabaseAdminClient();
 if(profile.role==="sales_executive"&&!anjana){const own=new Set(await getSalesExecutivePolicyIds(profile.id));ids=ids.filter(id=>own.has(id));}
 else if(rm!==null&&!rm.length)return NextResponse.json({}, {headers});
 if(!ids.length)return NextResponse.json({}, {headers});
 let query=admin.from("policies").select("id,business_line,customers!inner(id),vehicles(id,make,model,vehicle_type)").in("id",ids);
 if(profile.role==="sales_executive"&&!anjana){/* own policy IDs already intersected */}
 else if(profile.role==="backoffice_executive"){if(rm!==null)query=query.in("rm_employee_id",rm);}
 else if(anjana){const filter=operationsHeadPolicyFilter(anjana);if(!filter)return NextResponse.json({}, {headers});query=query.or(filter);}
 else {const filter=portfolio??(profile.role==="operations_head_life"?operationsHeadVisiblePolicyFilter(await getOperationsHeadDownlinePolicyScope(profile.id)):null);if(filter)query=query.or(filter);else if(rm!==null)query=query.in("rm_employee_id",rm);}
 const {data,error}=await query.returns<{id:string;business_line:string|null;vehicles:{id:string;make:string|null;model:string|null;vehicle_type:string|null}|null}[]>();
 if(error)return NextResponse.json({}, {status:503,headers});
 const rows=(data??[]).filter(row=>(row.business_line?.trim()||"Motor")==="Motor"&&row.vehicles);
 const unique=new Map<string,NonNullable<typeof rows[number]["vehicles"]>>();
 const key=(v:NonNullable<typeof rows[number]["vehicles"]>)=>JSON.stringify([v.make,v.model,v.vehicle_type]);
 for(const row of rows){const v=row.vehicles!;if(!unique.has(key(v)))unique.set(key(v),v);}
 const artwork=await loadCustomerHomeArtwork([...unique.values()]);
 const result:Record<string,string>={};
 for(const row of rows){const v=unique.get(key(row.vehicles!));if(v&&artwork[v.id])result[row.id]=artwork[v.id];}
 return NextResponse.json(result,{headers});
}
