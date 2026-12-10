import "server-only";
import { financialBaselineFromSnapshot } from "@/lib/endorsement-financial-baseline";
import type { EndorsementFinancialBaseline } from "@/lib/automatic-endorsement-adjustment";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { requireCapability } from "@/lib/master-data-server";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { requirePolicyIntakeFinalizer } from "@/lib/policy-intake-server";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { getPartnerEmployeeIntakeReadScope } from "@/lib/partner-policy-intake-read-access";
import { normalizePolicyNumber } from "@/lib/policy-intake-duplicate";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
// Server-only lookup: callers must have already authorized this exact policy.
function isMissingEndorsementColumn(error:{code:string;message:string},column:string){
 return ["42703","PGRST204"].includes(error.code)&&error.message.toLowerCase().includes(column);
}
type InsuredDetails={insured_name:string;insured_address:string|null;insured_phone:string|null;insured_email?:string|null;email_overridden?:boolean};
type VehicleDetails={registration:string;chassis:string;engine:string;specification:Record<string,string>};
export async function loadEndorsedCustomerDetails(admin:ReturnType<typeof createSupabaseAdminClient>,policyId:string,customerId:string,strict=false){
 const {data,error}=await admin.from("policy_endorsed_customer_details").select("insured_name,insured_address,insured_phone,insured_email,email_overridden").eq("policy_id",policyId).eq("customer_id",customerId).maybeSingle<InsuredDetails>();
 if(!error)return data;
 if(isMissingEndorsementColumn(error,"insured_email")||isMissingEndorsementColumn(error,"email_overridden")){
   const previous=await admin.from("policy_endorsed_customer_details").select("insured_name,insured_address,insured_phone").eq("policy_id",policyId).eq("customer_id",customerId).maybeSingle<InsuredDetails>();
   if(!previous.error)return previous.data;
   if(!strict&&isMissingEndorsementColumn(previous.error,"insured_phone")){const legacy=await admin.from("policy_endorsed_customer_details").select("insured_name,insured_address").eq("policy_id",policyId).eq("customer_id",customerId).maybeSingle<Omit<InsuredDetails,"insured_phone">>();if(!legacy.error)return legacy.data?{...legacy.data,insured_phone:null}:null;}
 }
 // A rolling deployment can encounter the old schema. Keep old endorsed values,
 // never replace them with master data; an endorsement write still fails closed.
 if(!strict&&isMissingEndorsementColumn(error,"insured_phone")){
   const legacy=await admin.from("policy_endorsed_customer_details").select("insured_name,insured_address").eq("policy_id",policyId).eq("customer_id",customerId).maybeSingle<Omit<InsuredDetails,"insured_phone">>();
   if(!legacy.error)return legacy.data?{...legacy.data,insured_phone:null}:null;
 }
 if(!strict&&process.env.POLICY_ENDORSEMENT_ENABLED!=="true"&&["42P01","PGRST205"].includes(error.code))return null;
 console.error("Endorsed insured details lookup failed",{code:error.code});
 throw Error("Endorsed insured details unavailable");
}
export async function loadEndorsedVehicleDetails(admin:ReturnType<typeof createSupabaseAdminClient>,policyId:string,vehicleId:string,strict=false){
 const {data,error}=await admin.from("policy_endorsed_vehicle_details").select("registration,chassis,engine,specification").eq("policy_id",policyId).eq("vehicle_id",vehicleId).maybeSingle<VehicleDetails>();
 if(!error)return data;
 if(!strict&&isMissingEndorsementColumn(error,"specification")){
   const legacy=await admin.from("policy_endorsed_vehicle_details").select("registration,chassis,engine").eq("policy_id",policyId).eq("vehicle_id",vehicleId).maybeSingle<Omit<VehicleDetails,"specification">>();
   if(!legacy.error)return legacy.data?{...legacy.data,specification:{}}:null;
 }
 if(!strict&&process.env.POLICY_ENDORSEMENT_ENABLED!=="true"&&["42P01","PGRST205"].includes(error.code))return null;
 console.error("Endorsed vehicle details lookup failed",{code:error.code});
 throw Error("Endorsed vehicle details unavailable");
}
/** Expected, recoverable relationship validation failure; never bypass the save guard. */
export class EndorsementRelationshipError extends Error {
 constructor(public readonly missingPolicyNumber:boolean,public readonly manualDocumentId:string|null=null,public readonly manualMotor=false,public readonly manualDocumentVersion:{objectId:string;updatedAt:string}|null=null){super("Original policy relationship requires verification");this.name="EndorsementRelationshipError";}
}
export async function loadEndorsementContext(policyId:string,intakeId:string){
 if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true")throw Error("Endorsements are not enabled");
 const profile=await requirePolicyEditor(policyId);
 const direct=intakeId==="direct";
 if(direct){if(!canStartPolicyEditEndorsementForRole(profile.role)||!await hasEffectiveCapability(profile,"finalize_policy_intakes","approve"))throw Error("Endorsement access denied");}
 else await requirePolicyIntakeFinalizer(intakeId);
 if(!await canAccessPolicy(profile.id,profile.role,policyId,"view_policies",true))throw Error("Endorsement access denied");
 const admin=createSupabaseAdminClient();
 const p=await admin.from("policies").select("id,policy_no,business_line,updated_at,vehicle_id,customer_id,issuance_date").eq("id",policyId).maybeSingle();
 if(p.error||!p.data||!["Motor","Non Motor","Life","Health"].includes(p.data.business_line))throw Error("Endorsement is not eligible");
 let fields:Array<{key:string;value:string}>=[];
 let intakePolicyType=p.data.business_line==="Non Motor"?"non_motor":String(p.data.business_line).toLowerCase();
 let documentId="direct",fileName="",manualEligible=false,manualVerification=false;
 let manualDocumentVersion:{objectId:string;updatedAt:string}|null=null;
 if(!direct){
 const scope=await getPartnerEmployeeIntakeReadScope({actor_kind:"employee",profile_id:profile.id});
 let scoped=admin.from("policy_intake_requests").select("id,status,policy_type,final_policy_id,assigned_to_profile_id,ocr_fields,storage_bucket,storage_path,processing_lane").eq("id",intakeId);
 if(scope.mode==="none")throw Error("Intake access denied");
 if(scope.mode==="or")scoped=scoped.or(scope.predicates);
 if(scope.mode==="submitter")scoped=scoped.eq("submitted_by_profile_id",scope.profileId);
 const [i,d]=await Promise.all([scoped.maybeSingle(),admin.from("policy_intake_documents").select("id,file_name,storage_bucket,storage_path").eq("intake_id",intakeId).eq("is_current",true).maybeSingle()]);
 if(i.error||d.error||!i.data||!d.data||i.data.final_policy_id||!["motor","non_motor","life","health"].includes(i.data.policy_type)||!["processing","ready_for_review","in_review","needs_attention"].includes(i.data.status)||i.data.assigned_to_profile_id&&i.data.assigned_to_profile_id!==profile.id||i.data.storage_bucket!==d.data.storage_bucket||i.data.storage_path!==d.data.storage_path)throw Error("Endorsement is not eligible");
 fields=Array.isArray(i.data.ocr_fields)?i.data.ocr_fields as Array<{key:string;value:string}>:[];
 intakePolicyType=String(i.data.policy_type);documentId=String(d.data.id);fileName=String(d.data.file_name);
 manualEligible=i.data.processing_lane==="manual"&&intakePolicyType===(p.data.business_line==="Non Motor"?"non_motor":String(p.data.business_line).toLowerCase())&&canStartPolicyEditEndorsementForRole(profile.role)&&await hasEffectiveCapability(profile,"finalize_policy_intakes","approve");
 }
 const [v,customer]=await Promise.all([p.data.vehicle_id?admin.from("vehicles").select("vehicle_no,chassis_no,engine_no,updated_at").eq("id",p.data.vehicle_id).single():Promise.resolve({data:null,error:null}),admin.from("customers").select("contact_name,address,updated_at").eq("id",p.data.customer_id).single()]);
 if(customer.error||!customer.data||v.error||(p.data.business_line==="Motor"&&!v.data))throw Error("Master details unavailable");
 const correctedCustomer=await loadEndorsedCustomerDetails(admin,policyId,String(p.data.customer_id),true);
 const correctedVehicle=p.data.vehicle_id?await loadEndorsedVehicleDetails(admin,policyId,String(p.data.vehicle_id),true):null;
 if(direct)fields=[{key:"policy_number",value:String(p.data.policy_no??"")}];
 if(manualEligible&&!normalizePolicyNumber(fields.find(f=>f.key==="policy_number")?.value??"")){
   const evidence=await admin.rpc("get_manual_endorsement_verification_v1",{p_policy_id:policyId,p_intake_id:intakeId,p_document_id:documentId,p_actor:profile.id}).maybeSingle<{policy_number:string;printed_policy_number:string;registration:string;chassis:string}>();
   // During a rolling release the old schema must still fail closed, not crash the recovery UI.
   if(evidence.error&&!["PGRST202","42883"].includes(evidence.error.code))throw Error("Manual endorsement verification unavailable");
   if(evidence.data){manualVerification=true;fields=[{key:"policy_number",value:evidence.data.printed_policy_number},{key:"vehicle_registration_number",value:evidence.data.registration},{key:"vehicle_chassis_number",value:evidence.data.chassis}];}
   else if(!evidence.error){
     const version=await admin.rpc("get_manual_endorsement_document_version_v1",{p_intake_id:intakeId,p_document_id:documentId,p_actor:profile.id}).maybeSingle<{object_id:string;object_updated_at:string}>();
     if(!version.error&&version.data)manualDocumentVersion={objectId:version.data.object_id,updatedAt:version.data.object_updated_at};
   }
 }
 const field=(k:string)=>normalizePolicyNumber(fields.find(f=>f.key===k)?.value??"");
 const incoming=field("policy_number");
 const alias=incoming?await admin.from("policy_endorsement_numbers").select("policy_id").eq("normalized_number",incoming).maybeSingle():null;
 if(alias?.error)throw Error("Policy number verification unavailable");
 if(alias?.data&&alias.data.policy_id!==policyId)throw Error("Policy number belongs to another policy");
 if(v.error||!incoming||!(incoming===normalizePolicyNumber(p.data.policy_no)||alias?.data?.policy_id===policyId||field("vehicle_registration_number")&&field("vehicle_registration_number")===normalizePolicyNumber(v.data?.vehicle_no??"")||field("vehicle_chassis_number")&&field("vehicle_chassis_number")===normalizePolicyNumber(v.data?.chassis_no??"")))throw new EndorsementRelationshipError(!incoming,!incoming&&manualDocumentVersion?documentId:null,p.data.business_line==="Motor",manualDocumentVersion);
 if(["Life","Health"].includes(p.data.business_line)&&(intakePolicyType!==p.data.business_line.toLowerCase()||!(incoming===normalizePolicyNumber(p.data.policy_no)||alias?.data?.policy_id===policyId)))throw new EndorsementRelationshipError(!incoming);
 const targetVehicles=!direct&&p.data.business_line==="Non Motor"&&canAccessPolicyCommercials(profile,profile.role==="operations_head_life")?await admin.from("vehicles").select("id,vehicle_no,chassis_no,vehicle_class_code,vehicle_type,updated_at").eq("customer_id",p.data.customer_id).order("vehicle_no").limit(500):{data:[],error:null};
 if(targetVehicles.error)throw Error("Customer vehicles unavailable");
 const eligibleVehicles=(targetVehicles.data??[]).filter(v=>(field("vehicle_registration_number")&&field("vehicle_registration_number")===normalizePolicyNumber(v.vehicle_no??""))||(field("vehicle_chassis_number")&&field("vehicle_chassis_number")===normalizePolicyNumber(v.chassis_no??""))).map(v=>({id:String(v.id),label:String(v.vehicle_no),revision:String(v.updated_at),vehicleClass:String(v.vehicle_class_code||v.vehicle_type||"")}));
 // Document actions use the same already-authorized policy and current intake.
 const original=await admin.from("policy_documents").select("storage_bucket,storage_path").eq("policy_id",policyId).eq("document_type","policy_copy").order("created_at",{ascending:true}).order("id",{ascending:true}).limit(1).maybeSingle();
 if(original.error)throw Error("Original policy copy unavailable");
 const originalLink=original.data?await admin.storage.from(original.data.storage_bucket).createSignedUrl(original.data.storage_path,3600):{data:null,error:null};
 const commercialAccess=canAccessPolicyCommercials(profile,profile.role==="operations_head_life");
 let financiallySettled=false;
 let financialBaseline:EndorsementFinancialBaseline|null=null;
 if(commercialAccess){
   // Mirror the atomic save's settled criteria for presentation only.
   // The RPC independently rechecks the current state when saving.
   const [invoice,payable,bill,reconciliation,period,payin,payout]=await Promise.all([
     admin.from("accounts_invoice_lines").select("policy_id").eq("policy_id",policyId).limit(1),
     admin.from("partner_payables").select("policy_id").eq("policy_id",policyId).limit(1),
     admin.from("policy_payin_bills").select("policy_id").eq("policy_id",policyId).limit(1),
     admin.from("reconciliation_lines").select("policy_id").eq("policy_id",policyId).limit(1),
     p.data.issuance_date?admin.from("accounting_periods").select("status").eq("status","Closed").lte("period_start",p.data.issuance_date).gte("period_end",p.data.issuance_date).limit(1):Promise.resolve({data:[],error:null}),
     admin.from("policy_payin_details").select("commercial_status").eq("policy_id",policyId).eq("commercial_status","reviewed").limit(1),
     admin.from("policy_intermediary_payouts").select("policy_id").eq("policy_id",policyId).or("status.neq.Pending,status.is.null,commercial_status.eq.reviewed,payout_date.not.is.null,voucher_number.not.is.null").limit(1)
   ]);
   const checks=[invoice,payable,bill,reconciliation,period,payin,payout];
   if(checks.some(x=>x.error))throw Error("Endorsement financial status unavailable");
   financiallySettled=checks.some(x=>Boolean(x.data?.length));
   const [snapshot,previous]=await Promise.all([admin.rpc("policy_endorsement_snapshot_v1",{p_policy_id:policyId}),admin.from("policy_endorsement_financial_adjustments").select("id").eq("policy_id",policyId).neq("status","Rejected").limit(1)]);
   if(snapshot.error||!snapshot.data||previous.error)throw Error("Endorsement financial baseline unavailable");
   financialBaseline=financialBaselineFromSnapshot(snapshot.data,financiallySettled,Boolean(previous.data?.length));
 }
 return {manualVerification,financiallySettled,financialBaseline,originalCopyUrl:originalLink.data?.signedUrl??null,sourceBusinessLine:String(p.data.business_line),intakePolicyType,targetVehicles:eligibleVehicles,intakeId,documentId,revision:String(p.data.updated_at),fileName,incomingNumber:fields.find(f=>f.key==="policy_number")?.value??"",name:String(correctedCustomer?.insured_name??customer.data.contact_name??""),address:String(correctedCustomer?correctedCustomer.insured_address??"":customer.data.address??""),customerRevision:String(customer.data.updated_at),vehicleRevision:String(v.data?.updated_at??""),registration:String(correctedVehicle?.registration??v.data?.vehicle_no??""),chassis:String(correctedVehicle?.chassis??v.data?.chassis_no??""),engine:String(correctedVehicle?.engine??v.data?.engine_no??"")};
}
export type EndorsementHistory={id:string;created_at:string;before_details:Record<string,unknown>;file_name:string;document_id:string;original_document_id:string;original_file_name:string};
export async function loadEndorsementHistory(policyId:string,readOnly=false):Promise<EndorsementHistory[]>{
 const profile=readOnly?await requireCapability("view_policies"):await requirePolicyEditor(policyId);
 if(!await canAccessPolicy(profile.id,profile.role,policyId,"view_policies"))return [];
 const admin=createSupabaseAdminClient();
 const {data,error}=await admin.from("policy_endorsements").select("id,created_at,before_details,file_name,document_id,original_document_id,original_file_name").eq("policy_id",policyId).order("created_at",{ascending:true}).order("id",{ascending:true}).returns<EndorsementHistory[]>();
 if(error){if(error.code==="42P01"||error.code==="PGRST205")return [];throw Error("Endorsement history unavailable");}
 return (data??[]).map(r=>{if(!readOnly&&canAccessPolicyCommercials(profile,profile.role==="operations_head_life"))return r;const {payin,payout,life_health_case,life_health,non_motor,...safe}=r.before_details;void payin;void payout;
 const pick=(source:unknown,fields:string[])=>source&&typeof source==="object"&&!Array.isArray(source)?Object.fromEntries(Object.entries(source).filter(([k])=>fields.includes(k))):null;
 const safeNonMotor=pick(non_motor,["category","risk_title","risk_location","occupancy_type","transit_from","transit_to","transit_mode","nature_of_business","liability_type","employee_count","annual_wages","annual_turnover","sum_insured","deductible","proposal_number","previous_insurer","previous_policy_number","previous_claims","add_ons","warranties","special_conditions","endorsements"]);
 if(safeNonMotor&&non_motor&&typeof non_motor==="object")safeNonMotor.risk_details=pick((non_motor as Record<string,unknown>).risk_details,["cargoDescription","projectName","cpmMake","cpmModel","cpmFuel","cpmYear","cpmCapacity","cpmChassis","cpmEngine"]);
 const safeLife=pick(life_health,["proposal_number","premium_paying_term","policy_duration","payment_frequency","payment_mode"]);
 const safeCase=pick(life_health_case,["product_name","proposal_number","sourcing_date"]);
 const policy=safe.policy as Record<string,unknown>|null;
 // Policy-level history is an explicit public-to-editor allowlist, not a raw database row.
 const keys=["policy_no","policy_code","business_line","policy_type","policy_product","insurance_company_id","start_date","end_date","issuance_date","idv","insured_declared_value","tp_valid_upto","cpa_valid_upto","premium_amount","remarks","rm_name","intermediary_code","intermediary_type","lead_source"];
 return {...r,before_details:{...safe,non_motor:safeNonMotor,life_health:safeLife,life_health_case:safeCase,policy:policy?Object.fromEntries(keys.filter(k=>k in policy).map(k=>[k,policy[k]])):null}};});
}
