'use strict';
const assert=require('node:assert/strict');
const {reviewOnlyUiicContract,CHECK_TP,CHECK_BUNDLED}=require('./uiic-review-only-integration-contract.cjs');
async function main(){
 const {assessUiicVerifiedSourceForCanonicalReview:verify}=await import('../../apps/web-portal/lib/policy-uiic-tp-bundled-source-contract.mjs');
 const ids={intake_id:'00000000-0000-4000-8000-000000000001',document_id:'00000000-0000-4000-8000-000000000002',request_id:'00000000-0000-4000-8000-000000000003'};
 const evidence=(tp)=>({insurer_name:'United India Insurance Company Limited',policy_number:'2230003126P123456789',
  insured_name:'MR TEST INSURED',policy_issuance_date:'2026-11-23',
  policy_start_date:'2026-11-24',policy_end_date:'2027-11-23',
  third_party_start_date:'2026-11-24',third_party_end_date:tp?'2027-11-23':'2029-11-23',
  vehicle_registration_number:tp?'HR44D6619':'NEW',vehicle_registration_status:tp?'registered':'registration_pending',
  vehicle_make:tp?'BAJAJ AUTO LTD':'VOLKSWAGEN',vehicle_model:tp?'PLATINA':'VIRTUS',
  vehicle_engine_number:'DZUBUH66643',vehicle_chassis_number:'MD2A20BY4BC123456',
  vehicle_fuel_type:'Petrol',vehicle_manufacturing_year:'2011',vehicle_capacity:'100',
  idv:tp?0:1700516,od_premium:tp?0:26701,tp_premium:tp?714:11115,
  cpa_premium:tp?0:325,cpa_disposition:tp?'removed_no_valid_driving_license':'charged_per_policy_schedule',
  cpa_start_date:tp?null:'2026-11-24',cpa_end_date:tp?null:'2027-11-23',
  net_premium:tp?714:37816,gst_premium:tp?128:6807,gross_premium:tp?842:44623,stamp_duty:1});
 const response=(tp)=>{
  const family=tp?'two_wheeler_liability_only':'private_car_bundled';
  const checks=tp?CHECK_TP:CHECK_BUNDLED;
  const held=reviewOnlyUiicContract({family,source_checks_passed:true,checks:Object.fromEntries(checks.map(k=>[k,true])),evidence:evidence(tp)},ids);
  return {...held,ok:true,validation_passed:true,booking_authorized:false,warnings:[],error_code:undefined};
 };
 const tp=response(true),bundled=response(false);
 const clone=o=>JSON.parse(JSON.stringify(o));
 let n=0;
 const eq=(a,b,msg)=>{assert.equal(a,b,msg);n++};
 const t=verify(tp,ids),b=verify(bundled,ids);
 eq(t.verified,true,'TP authentic product source');
 eq(b.verified,true,'bundled authentic product source');
 eq(t.bookingAuthorized,false,'TP never auto-book');
 eq(b.bookingAuthorized,false,'bundled never auto-book');
 eq(t.candidateCanonicalPremium.od,'0','TP OD zero');
 eq(t.candidateCanonicalPremium.tp,'714','TP only net TP');
 eq(t.candidateCanonicalPremium.cpa,'0','TP documented zero CPA');
 eq(t.candidateCanonicalPremium.cpaOpted,'No','TP opted no');
 eq(b.candidateCanonicalPremium.od,'26701','bundled own damage');
 eq(b.candidateCanonicalPremium.tp,'10790','bundled TP excludes CPA already included');
 eq(b.candidateCanonicalPremium.cpa,'325','bundled CPA once');
 eq(b.candidateCanonicalPremium.cpaOpted,'Yes','bundled CPA opted');
 eq(b.vehicleRegistration.status,'registration_pending','NEW registration status');
 eq(b.vehicleRegistration.plate,null,'never invent plate');
 eq(b.coverage.tpEnd,'2029-11-23','three-year liability preserved');
 eq(b.coverage.cpaEnd,'2027-11-23','CPA one-year source preserved');
 eq(b.blockers.includes('canonical_cpa_validity_trigger_conflict'),true,'published canonical trigger misbooks CPA');
 eq(b.blockers.includes('new_unregistered_chassis_canonical_mapping_pending'),true,'canonical NEW remains held');
 const wrong=(original,transform,reason)=>{const changed=clone(original);transform(changed);eq(verify(changed,ids).reason,reason,'negative '+reason)};
 wrong(tp,p=>p.ok=false,'uiic_source_flags_invalid');
 wrong(tp,p=>p.booking_authorized=true,'uiic_source_flags_invalid');
 wrong(tp,p=>p.checks.tp_cpa_removed_per_source_and_zero_csi=false,'uiic_product_check_set_invalid');
 wrong(tp,p=>p.fields.find(f=>f.key==='cpa_premium').value='325','uiic_printed_premium_reconciliation_invalid');
 wrong(tp,p=>p.fields.find(f=>f.key==='cpa_premium').evidence='Unverified source description','uiic_cpa_evidence_invalid');
 wrong(tp,p=>p.premium_components.cpaSourceDisposition='unknown','uiic_product_specific_financial_evidence_invalid');
 wrong(tp,p=>p.premium_components.gross=843,'uiic_printed_premium_reconciliation_invalid');
 wrong(tp,p=>p.premium_components.tp=715,'uiic_printed_premium_reconciliation_invalid');
 wrong(tp,p=>p.fields.push({...p.fields[0]}),'uiic_source_field_count_invalid');
 wrong(tp,p=>p.fields.find(f=>f.key==='vehicle_registration_status').value='registration_pending','uiic_vehicle_registration_status_invalid');
 wrong(bundled,p=>p.fields.find(f=>f.key==='vehicle_registration_status').value='registered','uiic_vehicle_registration_status_invalid');
 wrong(bundled,p=>p.fields.find(f=>f.key==='third_party_end_date').value='2027-11-23','uiic_coverage_period_invalid');
 wrong(bundled,p=>p.premium_components.cpa=0,'uiic_printed_premium_reconciliation_invalid');
 wrong(bundled,p=>p.premium_components.cpaCoverageEnd='2029-11-23','uiic_cpa_policy_term_source_invalid');
 wrong(bundled,p=>p.premium_components.gross=44624,'uiic_printed_premium_reconciliation_invalid');
 wrong(bundled,p=>p.fields.find(f=>f.key==='vehicle_chassis_number').value='','uiic_field_provenance_invalid');
 wrong(tp,p=>p.parser_id='united_india_gcv_native_pdf','uiic_unknown_parser');
 eq(verify(tp,{...ids,request_id:'00000000-0000-4000-8000-000000000004'}).reason,'uiic_identity_binding_invalid','request ID binding');
 return n;
}
module.exports={main};
if(require.main===module)main().then(n=>console.log('PASS',n,'UIIC real web-source contract checks')).catch(e=>{console.error(e);process.exitCode=1});
