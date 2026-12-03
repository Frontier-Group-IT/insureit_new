'use strict';
const assert=require('node:assert/strict');
const {simulateAgentBIsolatedHttp:run,EXPECTED_ORIGIN,EXACT_PATH}=require('./uiic-isolated-http-bridge.cjs');
const {reviewOnlyUiicContract:contract,CHECK_TP}=require('./uiic-review-only-integration-contract.cjs');
const ids={intake_id:'00000000-0000-4000-8000-000000000001',document_id:'00000000-0000-4000-8000-000000000002',request_id:'00000000-0000-4000-8000-000000000003'};
const evidence={insurer_name:'United India Insurance Company Limited',policy_number:'2230003126P123456789',insured_name:'MR SYNTHETIC',
 policy_issuance_date:'2026-11-23',policy_start_date:'2026-11-24',policy_end_date:'2027-11-23',
 third_party_start_date:'2026-11-24',third_party_end_date:'2027-11-23',
 vehicle_registration_number:'HR44D6619',vehicle_registration_status:'registered',
 vehicle_make:'BAJAJ AUTO LTD',vehicle_model:'PLATINA',vehicle_engine_number:'DZUBUH66643',
 vehicle_chassis_number:'MD2A20BY4BC123456',vehicle_fuel_type:'Petrol',
 vehicle_manufacturing_year:'2011',vehicle_capacity:'100',idv:0,od_premium:0,tp_premium:714,
 net_premium:714,gst_premium:128,gross_premium:842,stamp_duty:1,cpa_premium:0,cpa_disposition:'removed_no_valid_driving_license'};
const payload=contract({family:'two_wheeler_liability_only',source_checks_passed:true,
 checks:Object.fromEntries(CHECK_TP.map(k=>[k,true])),evidence},ids);
const copy=x=>JSON.parse(JSON.stringify(x));
const request={url:EXPECTED_ORIGIN+EXACT_PATH,method:'POST',headerToken:'S'.repeat(40),
 ids,body:ids,mimeType:'application/pdf',pdfByteLength:124697,pdfHeader:'%PDF-'};
const reply={status:200,contentType:'application/json',json:payload};
async function main(){
 let n=0;
 async function expect(why,change,status,reason){
  const actual=await run({...request,...change},async()=>reply);
  assert.equal(actual.status,status,why); if(reason)assert.equal(actual.reason,reason,why);
  n++;
 }
 const successful=await run(request,async envelope=>{
   assert.equal(envelope.target,EXPECTED_ORIGIN+EXACT_PATH);
   assert.equal(envelope.requestIds.request_id,ids.request_id);
   assert.equal(Object.hasOwn(envelope,'headerToken'),false,'no credentials sent');
   assert.equal(Object.hasOwn(envelope,'pdfBytes'),false,'no PDF bytes sent');
   return reply;
 });
 assert.equal(successful.status,'held_for_review');n++;
 assert.equal(successful.bookingAllowed,false);n++;
 assert.equal(successful.persistenceAllowed,false);n++;
 assert.equal(successful.previewCompatible,true);n++;
 assert.equal(successful.validationBlockers.includes('shared_web_n8n_contract_unadmitted'),true);n++;
 await expect('wrong production URL',{url:'https://n8n.nishant.uk/webhook/insureit-policy-intake-icici-v1'},'blocked','test_target_rejected');
 await expect('http hostname change',{url:'https://agent-b-preview.invalid.evil.com/__agent_b__/review_only'},'blocked','test_target_rejected');
 await expect('http query injection',{url:request.url+'?signed_pdf_url=x'},'blocked','test_target_rejected');
 await expect('test URL encoded path',{url:EXPECTED_ORIGIN+'/__agent_b__/%2Freview_only'},'blocked','test_target_rejected');
 await expect('GET disallowed',{method:'GET'},'blocked','http_method_rejected');
 await expect('short credential',{headerToken:'short'},'blocked','test_auth_missing');
 await expect('invalid identity',{ids:{...ids,request_id:'bad'}},'blocked','request_identity_invalid');
 await expect('mismatched body',{body:{...ids,request_id:'00000000-0000-4000-8000-000000000004'}},'blocked','request_body_identity_mismatch');
 await expect('extra request field',{body:{...ids,signed_pdf_url:'do-not-log'}},'blocked','request_body_identity_mismatch');
 await expect('invalid PDF mime',{mimeType:'text/html'},'blocked','pdf_input_invalid');
 await expect('invalid PDF header',{pdfHeader:'NOTPDF'},'blocked','pdf_input_invalid');
 await expect('PDF too large',{pdfByteLength:4*1024*1024+1},'blocked','pdf_input_invalid');
 await expect('production action requested',{productionWebhook:true},'blocked','production_side_effect_requested');
 await expect('booking requested',{bookingRequested:true},'blocked','production_side_effect_requested');
 await expect('persistence requested',{persistenceRequested:true},'blocked','production_side_effect_requested');
 assert.equal((await run(request,undefined)).reason,'no_isolated_transport');n++;
 assert.equal((await run(request,async()=>{throw Error('secret')})).reason,'isolated_transport_failed');n++;
 assert.equal((await run(request,async()=>({...reply,status:403}))).reason,'isolated_http_non_2xx');n++;
 assert.equal((await run(request,async()=>({...reply,status:502}))).reason,'isolated_http_non_2xx');n++;
 assert.equal((await run(request,async()=>({...reply,contentType:'text/html'}))).reason,'isolated_content_type_rejected');n++;
 assert.equal((await run(request,async()=>({...reply,json:{...payload,ok:true}}))).reason,'candidate_response_invalid');n++;
 assert.equal((await run(request,async()=>({...reply,json:{...payload,auto_finalize_allowed:true}}))).reason,'candidate_response_invalid');n++;
 assert.equal((await run(request,async()=>({...reply,json:{...payload,request_id:'00000000-0000-4000-8000-000000000004'}}))).reason,'candidate_response_invalid');n++;
 assert.equal((await run(request,async()=>({...reply,json:{...payload,fields:[]}}))).reason,'candidate_response_invalid');n++;
 assert.equal((await run(request,async()=>({...reply,json:{...payload,premium_components:{...payload.premium_components,gross:843}}}))).reason,'candidate_response_invalid');n++;
 assert.equal((await run(request,async()=>({...reply,json:{...payload,parser_id:'united_india_gcv_native_pdf'}}))).reason,'candidate_response_invalid');n++;
 console.log('PASS '+n+' isolated non-booking HTTP transport assertions');
 return n;
}
module.exports={main};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
