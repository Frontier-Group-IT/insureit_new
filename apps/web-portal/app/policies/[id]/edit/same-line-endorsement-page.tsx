import { AppShell } from "@/components/shell";
import { loadEndorsementContext,loadEndorsedCustomerDetails } from "@/lib/policy-endorsement-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { SameLineEndorsementForm } from "@/components/same-line-endorsement-form";
export async function SameLineEndorsementPage({policyId,intakeId,businessLine,commercialAccess}:{policyId:string;intakeId:string;businessLine:"Non Motor"|"Life"|"Health";commercialAccess:boolean}){
 const ctx=await loadEndorsementContext(policyId,intakeId);
 const admin=createSupabaseAdminClient();
 const {data:policy,error}=await admin.from("policies").select("customer_id,policy_no,policy_product,remarks,start_date,end_date,issuance_date,premium_amount").eq("id",policyId).single();
 if(error||!policy)throw Error("Policy unavailable");
 const correction=await loadEndorsedCustomerDetails(admin,policyId,policy.customer_id,true);
 const {data:customer,error:customerError}=await admin.from("customers").select("phone").eq("id",policy.customer_id).single();
 if(customerError||!customer)throw Error("Customer unavailable");
 let details:Record<string,string>={};
 if(businessLine==="Non Motor"){const {data,error}=await admin.from("non_motor_policy_details").select("risk_title,risk_location").eq("policy_id",policyId).single();if(error||!data)throw Error("Non-Motor details unavailable");details={riskTitle:data.risk_title??"",riskLocation:data.risk_location??"",oldRiskTitle:data.risk_title??"",oldRiskLocation:data.risk_location??""};}
 else{const {data,error}=await admin.from("life_health_policy_details").select("payment_mode").eq("policy_id",policyId).single();if(error||!data)throw Error("Life/Health details unavailable");details={paymentMode:data.payment_mode??"",oldPaymentMode:data.payment_mode??""};}
 return <AppShell title="Process as Endorsement"><SameLineEndorsementForm policyId={policyId} businessLine={businessLine} originalCopyUrl={ctx.originalCopyUrl} financiallySettled={ctx.financiallySettled} commercialAccess={commercialAccess} summary={{product:policy.policy_product??"",start:policy.start_date??"",end:policy.end_date??"",issuance:policy.issuance_date??"",premium:String(policy.premium_amount??"")}} initial={{intakeId,documentId:ctx.documentId,revision:ctx.revision,customerRevision:ctx.customerRevision,policyNumber:ctx.incomingNumber||policy.policy_no||"",name:ctx.name,address:ctx.address,phone:correction?.insured_phone??customer.phone??"",remarks:policy.remarks??"",details,confirmed:false}}/></AppShell>;
}
