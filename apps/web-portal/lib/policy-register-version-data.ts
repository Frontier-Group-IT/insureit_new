import "server-only";
import type { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { PolicySearchVersion } from "@/lib/policy-register-version-search";

type HistoryProjection={id:string;created_at:string;policy_number:string|null;business_line:string|null;policy_type:string|null;policy_product:string|null;insurer_id:string|null;rm_name:string|null;intermediary_type:string|null;intermediary_code:string|null;source_name:string|null;customer_name:string|null;company_name:string|null;registration:string|null;chassis:string|null;engine:string|null;category:string|null;risk_title:string|null;risk_location:string|null;transit_from:string|null;transit_to:string|null;nature_of_business:string|null;liability_type:string|null;cargo:string|null;project:string|null;business:string|null};
type One<T>=T|T[]|null;
export type PolicyRegisterVersionData={
 lead_source?:string|null;
 policy_endorsements?:HistoryProjection[]|null;
 policy_endorsed_customer_details?:One<{insured_name:string|null}>;
 policy_endorsed_vehicle_details?:One<{registration:string|null;chassis:string|null;engine:string|null}>;
};
const one=<T,>(v:One<T>|undefined):T|null=>Array.isArray(v)?v[0]??null:v??null;
const strings=(values:unknown[])=>values.filter((v):v is string=>typeof v==="string"&&Boolean(v.trim()));
// Only rows returned by the existing authorized register query enter this function.
// Projected search fields exclude all finance, contacts and raw JSON snapshots.
export async function enrichPolicyRegisterVersions<T extends PolicyRegisterVersionData & {customers:{contact_name:string|null}|null;vehicles:{vehicle_no:string|null;chassis_no:string|null;engine_no:string|null}|null}>(admin:ReturnType<typeof createSupabaseAdminClient>,rows:T[]){
 const insurerIds=[...new Set(rows.flatMap(r=>(r.policy_endorsements??[]).map(v=>v.insurer_id)).filter((v):v is string=>!!v))];
 const names=new Map<string,string>();
 for(let offset=0;offset<insurerIds.length;offset+=100){
   const result=await admin.from("insurance_companies").select("id,name").in("id",insurerIds.slice(offset,offset+100));
   if(result.error)throw Error("Policy history insurer lookup unavailable");
   for(const row of result.data??[])names.set(row.id,row.name);
 }
 return rows.map(row=>{
   const {policy_endorsements,policy_endorsed_customer_details,policy_endorsed_vehicle_details,...current}=row;
   const customer=one(policy_endorsed_customer_details),vehicle=one(policy_endorsed_vehicle_details);
   const historyVersions:PolicySearchVersion[]=[...(policy_endorsements??[])].sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id)).map(v=>({
     id:v.id,policyNumber:v.policy_number??"",
     fields:strings([v.policy_number,v.business_line,v.policy_type,v.policy_product,v.insurer_id?names.get(v.insurer_id):null,v.rm_name,v.intermediary_type,v.intermediary_code,v.source_name,v.customer_name,v.company_name,v.registration,v.chassis,v.engine,v.category,v.risk_title,v.risk_location,v.transit_from,v.transit_to,v.transit_from&&v.transit_to?`${v.transit_from} → ${v.transit_to}`:null,v.nature_of_business,v.liability_type,v.cargo,v.project,v.business]),
     identifiers:strings([v.policy_number,v.registration,v.chassis,v.engine,v.intermediary_code])
   }));
   return {...current,
     customers:current.customers&&customer?.insured_name?{...current.customers,contact_name:customer.insured_name}:current.customers,
     vehicles:current.vehicles&&vehicle?{...current.vehicles,vehicle_no:vehicle.registration??current.vehicles.vehicle_no,chassis_no:vehicle.chassis??current.vehicles.chassis_no,engine_no:vehicle.engine??current.vehicles.engine_no}:current.vehicles,
     historyVersions
   };
 });
}
