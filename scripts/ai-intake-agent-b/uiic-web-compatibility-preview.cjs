'use strict';
// Agent B isolated website-facing *compatibility preview*. NOT web validation,
// production parser admission, HTTP implementation or booking authorization.
// Input must be the unmodified review-only candidate n8n response.
const {CHECK_TP,CHECK_BUNDLED}=require('./uiic-review-only-integration-contract.cjs');
const IDS={
 united_india_two_wheeler_tp_native_pdf:{checks:CHECK_TP,product:'Third-Party Only',vehicleClass:'Two Wheeler',registered:true},
 united_india_private_car_bundled_native_pdf:{checks:CHECK_BUNDLED,product:'Bundled',vehicleClass:'Private Car',registered:false},
};
const REQUIRED=['insurer_name','policy_product','policy_number','insured_name',
 'policy_issuance_date','policy_start_date','policy_end_date',
 'third_party_start_date','third_party_end_date','vehicle_registration_number',
 'vehicle_registration_status','vehicle_class','vehicle_make','vehicle_model',
 'vehicle_engine_number','vehicle_chassis_number','vehicle_fuel_type',
 'vehicle_manufacturing_year','vehicle_capacity','idv','od_premium','tp_premium','cpa_premium'];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const money=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0
 &&x<=1e9&&Math.abs(Math.round(x*100)-x*100)<1e-7;
const cents=x=>Math.round(x*100);
const date=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x};
function assessIsolatedWebCompatibility(payload,ids={}){
 const blockers=[];
 const add=(key,condition)=>{if(!condition)blockers.push(key)};
 const spec=IDS[payload?.parser_id];
 if(!spec)return {shapeValid:false,candidatePreviewCompatible:false,
  autoBookAllowed:false,webParserAdmitted:false,blockers:['unknown_parser_id']};
 add('identity_binding_invalid',['intake_id','document_id','request_id'].every(k=>
   typeof ids[k]==='string'&&uuid.test(ids[k])&&payload?.[k]===ids[k]));
 add('contract_header_invalid',payload?.contract_version==='1'
   &&payload?.parser_version==='agent-b-isolated-source-v1'
   &&payload?.extraction_method==='native_pdf_text'
   &&payload?.ok===false&&payload?.validation_passed===false
   &&payload?.review_required===true&&payload?.auto_finalize_allowed===false
   &&payload?.candidate_source_checks_passed===true
   &&payload?.error_code==='agent_b_parser_admission_pending');
 const checks=payload?.checks||{};
 add('variant_check_set_invalid',checks&&typeof checks==='object'&&!Array.isArray(checks)
   &&Object.keys(checks).length===spec.checks.length
   &&spec.checks.every(k=>checks[k]===true));
 add('warnings_unexpected',Array.isArray(payload?.warnings)
   &&payload.warnings.length===1
   &&payload.warnings[0]==='Review required: parser_admission_pending');
 add('failed_checks_invalid',Array.isArray(payload?.failed_checks)
   &&payload.failed_checks.length===0);
 const fields=payload?.fields;
 const by=new Map();
 if(Array.isArray(fields))for(const f of fields){
  if(!f||typeof f!=='object'||typeof f.key!=='string'
    ||by.has(f.key)||!REQUIRED.includes(f.key)
    ||typeof f.label!=='string'||f.label.length>100
    ||typeof f.value!=='string'||!f.value.trim()||f.value.length>300
    ||f.confidence!==null||f.page!==null
    ||(f.key==='cpa_premium'
      ?f.evidence!==(spec.registered
        ?'UIIC policy: owner-driver CPA removed for no valid DL; CSI 0; TP-only invoice has no CPA charge'
        :'UIIC policy: printed Compulsory PA for Owner Driver charge and CPA cover period')
      :f.evidence!=='United India native PDF two-section product source')){
      blockers.push('field_shape_or_duplicate');break;
  }by.set(f.key,f.value);
 }
 add('required_field_set_invalid',Array.isArray(fields)
  &&fields.length===REQUIRED.length&&by.size===REQUIRED.length
  &&REQUIRED.every(k=>by.has(k)));
 const get=k=>by.get(k)||'';
 add('source_issuer_product_invalid',get('insurer_name')==='United India Insurance Company Limited'
   &&get('policy_product')===spec.product&&get('vehicle_class')===spec.vehicleClass
   &&/^\d{6,12}P\d{9}$/.test(get('policy_number')));
 add('source_dates_invalid',[
   'policy_issuance_date','policy_start_date','policy_end_date',
   'third_party_start_date','third_party_end_date'].every(k=>date(get(k)))
   &&get('policy_start_date')<=get('policy_end_date')
   &&get('third_party_start_date')===get('policy_start_date')
   &&(spec.registered?get('third_party_end_date')===get('policy_end_date'):
     get('third_party_end_date')>get('policy_end_date')));
 add('registration_profile_invalid',spec.registered?
   get('vehicle_registration_status')==='registered'
   &&/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(get('vehicle_registration_number')):
   get('vehicle_registration_status')==='registration_pending'
   &&get('vehicle_registration_number')==='NEW');
 add('vehicle_evidence_missing',['vehicle_make','vehicle_model','vehicle_engine_number',
  'vehicle_chassis_number','vehicle_fuel_type','vehicle_manufacturing_year',
  'vehicle_capacity'].every(k=>get(k).length>0));
 const premium=payload?.premium_components||{};
 add('premium_source_shape_invalid',[
  'od','tp','net','gst','gross','stampDuty'].every(k=>money(premium[k]))
   &&premium.source_accounting_verified===true
   &&cents(premium.od+premium.tp)===cents(premium.net)
   &&cents(premium.net+premium.gst)===cents(premium.gross)
   &&cents(Number(get('od_premium')))===cents(premium.od)
   &&cents(Number(get('tp_premium')))===cents(premium.tp));
 add('idv_product_requirement_invalid',spec.registered?
   get('idv')==='0'&&get('od_premium')==='0'
   &&premium.od===0&&premium.tp>0&&premium.cpa===0
   &&get('cpa_premium')==='0'&&premium.cpaSourceDisposition==='removed_no_valid_driving_license':
   Number(get('idv'))>0&&premium.od>0&&premium.tp>0
   &&money(premium.cpa)&&premium.cpa>0
   &&get('cpa_premium')===String(premium.cpa)
   &&premium.cpaSourceDisposition==='charged_per_policy_schedule');
 const shapeValid=blockers.length===0;
 // Incomplete CPA or canonical NEW registration requires coordinator
 // approval independently of successful source/response validation.
 const workflowBlockers=shapeValid?(spec.registered?
  ['shared_web_n8n_contract_unadmitted','canonical_booking_authorization_not_tested']:
  ['new_vehicle_canonical_mapping_pending','shared_web_n8n_contract_unadmitted']):[];
 return {shapeValid,candidatePreviewCompatible:shapeValid,
  autoBookAllowed:false,webParserAdmitted:false,
  blockers:[...new Set([...blockers,...workflowBlockers])]};
}
module.exports={assessIsolatedWebCompatibility,REQUIRED};
