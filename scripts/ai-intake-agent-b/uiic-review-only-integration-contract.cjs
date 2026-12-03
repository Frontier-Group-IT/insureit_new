'use strict';
// Agent B candidate ONLY. Not connected to live n8n worker/finalizer.
// Mirror response shape; never imply booking permission.
const CHECK_TP=[
'insurer_source','exact_supported_product','policy_certificate_match','insured_printed',
'issuance_date_source','receipt_issue_date_agreement','primary_period','liability_period',
'two_source_registration','engine_two_source','chassis_two_source','manufacturer_two_source',
'model_two_source','fuel_two_source','year_two_source','capacity_two_source','idv_product_rule',
'od_tp_product_rule','net_od_tp_reconciled','tax_printed','gross_net_tax_reconciled',
'stamp_separately_disclosed','tp_receipt_independent','tp_cpa_removed_per_source_and_zero_csi'];
const CHECK_BUNDLED=[
'insurer_source','exact_supported_product','policy_certificate_match','insured_printed',
'issuance_date_source','receipt_issue_date_agreement','primary_period','liability_period',
'cpa_period_and_premium_source','two_source_registration','engine_two_source',
'chassis_two_source','manufacturer_two_source','model_two_source','fuel_two_source',
'year_two_source','capacity_two_source','idv_product_rule','od_tp_product_rule',
'net_od_tp_reconciled','tax_printed','gross_net_tax_reconciled','stamp_separately_disclosed'];
const NAME_BY_FAMILY={
 two_wheeler_liability_only:'united_india_two_wheeler_tp_native_pdf',
 private_car_bundled:'united_india_private_car_bundled_native_pdf'};
const ALLOWED=new Set(['insurer_name','policy_number','insured_name','policy_product','policy_issuance_date',
'policy_start_date','policy_end_date','third_party_start_date','third_party_end_date',
'vehicle_registration_number','vehicle_registration_status','vehicle_make','vehicle_model',
'vehicle_engine_number','vehicle_chassis_number','vehicle_fuel_type','vehicle_manufacturing_year',
'vehicle_capacity','vehicle_class','idv','od_premium','tp_premium','cpa_premium']);
const complete=(v)=>typeof v==='string'&&v.trim()!==''&&v.length<=300;
const num=(v)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function reviewOnlyUiicContract(candidate,identity={}){
 const family=candidate?.family,parserId=NAME_BY_FAMILY[family];
 const required=family==='two_wheeler_liability_only'?CHECK_TP:family==='private_car_bundled'?CHECK_BUNDLED:null;
 const flags=Object.fromEntries((required||[]).map(k=>[k,candidate?.checks?.[k]===true]));
 const keys=Object.keys(candidate?.checks||{});
 const allChecks=!!required && keys.length===required.length
  &&required.every(k=>Object.hasOwn(candidate.checks,k)&&candidate.checks[k]===true)
  &&candidate.source_checks_passed===true;
 const values=candidate?.evidence||{};
 const requiredFields=['insurer_name','policy_number','insured_name','policy_issuance_date',
 'policy_start_date','policy_end_date','third_party_start_date','third_party_end_date',
 'vehicle_registration_number','vehicle_registration_status','vehicle_make','vehicle_model',
 'vehicle_chassis_number','vehicle_engine_number','vehicle_fuel_type','vehicle_manufacturing_year',
 'vehicle_capacity','idv','od_premium','tp_premium','cpa_premium'];
 const fieldValid=requiredFields.every(k=>k in values && (k==='idv'||k==='od_premium'||k==='tp_premium'||k==='cpa_premium'
  ?num(values[k]):complete(values[k])));
 const idv=values.idv,od=values.od_premium,tp=values.tp_premium;
 const net=values.net_premium,gst=values.gst_premium,gross=values.gross_premium;
 const stamp=values.stamp_duty,cpa=values.cpa_premium;
 const near=(a,b)=>num(a)&&num(b)&&Math.abs(Math.round(a*100)-Math.round(b*100))<=1;
 const premiumValid=num(net)&&num(gst)&&num(gross)&&num(stamp)
  &&near(od+tp,net)&&near(net+gst,gross)
  &&(family==='private_car_bundled'?num(cpa)&&cpa>0&&values.cpa_disposition==='charged_per_policy_schedule'
   :cpa===0&&values.cpa_disposition==='removed_no_valid_driving_license');
 const familyValid=family==='two_wheeler_liability_only' ? idv===0 && od===0 && num(tp)&&tp>0
  :family==='private_car_bundled'?num(idv)&&idv>0&&num(od)&&od>0&&num(tp)&&tp>0
  :false;
 const allowedIds=['intake_id','document_id','request_id'];
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const idsValid=allowedIds.every(k=>typeof identity[k]==='string'&&uuid.test(identity[k]));
 const dateFields=['policy_issuance_date','policy_start_date','policy_end_date','third_party_start_date','third_party_end_date'];
 const datesValid=dateFields.every(k=>{const v=values[k];if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;
   const date=new Date(v+'T00:00:00Z');return !Number.isNaN(date.getTime())&&date.toISOString().slice(0,10)===v;});
 const registrationValid=values.vehicle_registration_status==='registered'
   ?/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(values.vehicle_registration_number||'')
   :values.vehicle_registration_status==='registration_pending'&&values.vehicle_registration_number==='NEW';
 const insurerValid=values.insurer_name==='United India Insurance Company Limited';
 const policyNumberValid=/^\d{6,12}P\d{9}$/.test(values.policy_number||'');
 const coverageValid=datesValid&&values.policy_start_date<=values.policy_end_date
  &&values.third_party_start_date<=values.third_party_end_date
  &&(family==='two_wheeler_liability_only'?values.third_party_start_date===values.policy_start_date
    &&values.third_party_end_date===values.policy_end_date
    :values.third_party_start_date===values.policy_start_date
    &&values.third_party_end_date>values.policy_end_date);
 const cpaCoverageValid=family==='private_car_bundled'
  ?values.cpa_start_date===values.policy_start_date
    &&values.cpa_end_date===values.policy_end_date
    &&values.cpa_end_date<values.third_party_end_date
  :values.cpa_start_date==null&&values.cpa_end_date==null;
 const validated=Boolean(allChecks&&fieldValid&&familyValid&&coverageValid&&cpaCoverageValid&&registrationValid&&idsValid&&insurerValid&&policyNumberValid&&premiumValid);
 const fields=validated
  ?Object.entries({...values,policy_product:family==='two_wheeler_liability_only'?'Third-Party Only':'Bundled',
    vehicle_class:family==='two_wheeler_liability_only'?'Two Wheeler':'Private Car'})
   .filter(([k,v])=>ALLOWED.has(k)&&v!==null&&v!==undefined)
   .map(([key,value])=>({key,label:key,value:String(value),confidence:null,page:null,
     evidence:key==='cpa_premium'
       ?family==='two_wheeler_liability_only'
         ?'UIIC policy: owner-driver CPA removed for no valid DL; CSI 0; TP-only invoice has no CPA charge'
         :'UIIC policy: printed Compulsory PA for Owner Driver charge and CPA cover period'
       :'United India native PDF two-section product source'})):[];
 return {contract_version:'1',parser_id:parserId||'united_india_unknown_product_review_only',
  parser_version:'agent-b-isolated-source-v1',extraction_method:'native_pdf_text',
  ...(idsValid?{intake_id:identity.intake_id,document_id:identity.document_id,request_id:identity.request_id}:{}),
  // Source verification alone cannot admit a parser or permit booking.
  ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
  candidate_source_checks_passed:validated,
  checks:flags,failed_checks:validated?[]:Object.keys(flags).filter(k=>!flags[k]),
  fields,warnings:validated?['Review required: parser_admission_pending']:['Review required: source_or_identity_unverified'],
  premium_components:validated?{od,tp,net,gst,gross,stampDuty:stamp,cpa,cpaSourceDisposition:values.cpa_disposition,
    cpaCoverageStart:values.cpa_start_date??null,cpaCoverageEnd:values.cpa_end_date??null,
    source_accounting_verified:true}:{},
  error_code:validated?'agent_b_parser_admission_pending':'agent_b_source_or_identity_unverified'};
}
module.exports={reviewOnlyUiicContract,CHECK_TP,CHECK_BUNDLED};
