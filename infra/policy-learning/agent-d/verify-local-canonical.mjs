/** Authenticated isolated end-to-end POST MUST precede this read-only audit.
 * Uses only loopback Supabase API and an explicitly nonce-attested local DB.
 * Checks canonical source, finance, original policy copy and terminal ledger.
 */
import {createClient} from '@supabase/supabase-js';
const deny=code=>{throw Error('isolated_audit_'+code)};
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(url!=='http://127.0.0.1:54321'||!key)deny('not_local_database');
const id=process.argv[2],number=process.argv[3];
if(!/^[a-f0-9-]{36}$/i.test(id??'')||
  !['PIR-261202-41FF80','PIR-261202-9A7F7D'].includes(number))deny('identity_input_invalid');
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const nonce=process.env.INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE;
const t=await admin.rpc('agent_d_local_instance_attested_v1',{p_nonce:nonce});
if(t.error||t.data!==true)deny('local_db_attestation_failed');
const one=async(table,field,value,fields='*')=>{
 const {data,error}=await admin.from(table).select(fields).eq(field,value).limit(2);
 if(error||data?.length!==1)deny(table+'_missing_or_duplicate');
 return data[0];
};
const intake=await one('policy_intake_requests','intake_number',number);
if(intake.final_policy_id!==id||intake.status!=='completed'||!intake.finalized_at||
   !intake.finalized_by_profile_id)deny('intake_completion_mismatch');
const policy=await one('policies','id',id);
if(policy.customer_id==null||policy.vehicle_id!=null||
   policy.created_by!==intake.finalized_by_profile_id)deny('policy_ownership_or_creator_mismatch');
const customer=await one('customers','id',policy.customer_id);
if(!customer.phone||customer.phone!==intake.customer_mobile||
    !customer.contact_name&&!customer.company_name)deny('insured_customer_not_source_bound');
const [risk,money,payin,payout,bill,copy,ledger,source]=await Promise.all([
 one('non_motor_policy_details','policy_id',id),
 one('policy_premium_details','policy_id',id),
 one('policy_payin_details','policy_id',id),
 one('policy_intermediary_payouts','policy_id',id),
 one('policy_payin_bills','policy_id',id),
 one('policy_documents','policy_id',id),
 one('policy_intake_ai_auto_booking_attempts','intake_id',intake.id),
 one('agent_d_nonmotor_certified_source','intake_id',intake.id)
]);
const document=await one('policy_intake_documents','id',source.document_id);
const queue=await one('policy_intake_ai_processing_queue','intake_id',intake.id);
if(ledger.state!=='booked'||ledger.policy_id!==id||!ledger.finished_at||
   ledger.document_id!==document.id||
   ledger.extraction_fingerprint!==source.extraction_fingerprint||
   queue.document_id!==document.id||queue.extraction_fingerprint!==source.extraction_fingerprint||
   queue.state!=='verified'||queue.exception_codes?.length)
 deny('terminal_ledger_source_queue_mismatch');
if(copy.document_type!=='policy_copy'||copy.source_intake_id!==intake.id||
  copy.source_intake_document_id!==document.id||
  copy.storage_bucket!==document.storage_bucket||
  copy.storage_path!==document.storage_path||
  copy.file_size!==document.file_size||copy.mime_type!=='application/pdf')
 deny('original_private_policy_copy_not_linked');
const net=number.endsWith('41FF80')?14830:816.49;
const tax=number.endsWith('41FF80')?2669.40:146.97;
const gross=number.endsWith('41FF80')?17499.40:963;
const rounding=number.endsWith('41FF80')?0:-46;
if(Number(money.net_premium)!==net||
   Number(money.gst_amount)!==tax||
   Number(money.gross_premium)!==gross||
   Number(policy.premium_amount)!==gross||
   Number(source.rounding_paise)!==rounding||
   Number(source.gross_paise)!==Math.round(gross*100)||
   !risk.additional_details||
   risk.additional_details.pdfSha256!==source.pdf_sha256)
 deny('canonical_printed_finance_risk_or_sha_mismatch');
if(!payin||!payout||!bill||!source.intermediary_id||
   !source.operator_profile_id||!source.customer_id||
   source.customer_id!==customer.id)
 deny('finance_intermediary_rm_or_operator_missing');
const intermediary=await one('intermediaries','id',source.intermediary_id);
if(intermediary.account_status!=='active'||intermediary.intermediary_code!==intake.lead_source_code)
 deny('intermediary_identity_mismatch');
if(source.rm_employee_id){
 const rm=await one('employees','id',source.rm_employee_id);
 if(rm.employment_status!=='active')deny('rm_not_active');
}
const duplicate=await admin.from('policies').select('id',{count:'exact',head:true})
 .eq('policy_no_normalized',policy.policy_no_normalized);
if(duplicate.error||duplicate.count!==1)deny('duplicate_policy_detected');
// Report only sanitized status; never dump customer/source details.
console.log('PASS: isolated original-PDF canonical policy + identity + finance + pay-in + payout + bill + private copy + completion + ledger');
