import test from 'node:test';
import assert from 'node:assert/strict';
import {assessUiicGcvDirectConversion} from '../../../apps/web-portal/lib/policy-commercial-direct-eligibility.ts';
const amounts={od:18695,tp:44375,net:63070,gst:5640,gross:68710};
const printed={
 insured_name:'MR SOURCE TEST',policy_number:'2009003126P123456789',
 insurer_name:'United India Insurance Company Limited',
 policy_issuance_date:'2026-12-02',policy_start_date:'2026-12-03',
 policy_end_date:'2027-12-02',third_party_start_date:'2026-12-03',
 third_party_end_date:'2027-12-02',policy_product:'Goods Carrying Vehicle Package',
 vehicle_class:'Goods Carrying Vehicle',vehicle_make:'Tata Motors',
 vehicle_model:'SIGNA 2832.TK BSVI HD 16BOX',vehicle_fuel_type:'Diesel',
 vehicle_manufacturing_year:'2025',vehicle_capacity:'6702',
 vehicle_chassis_number:'MAT12345678901234',vehicle_engine_number:'52K12345678',
 vehicle_registration_status:'registered',vehicle_registration_number:'PB02FG7723',
 vehicle_rto_name:'AMRITSAR',idv:'3933000',od_premium:'18695',
 tp_premium:'44375',cpa_premium:'325',
};
const evidence={
 vehicle_rto_name:'UIIC PDF vehicle Registration Authority: RTO AMRITSAR INDIA',
 cpa_premium:'UIIC PDF Compulsory PA for Owner Driver: 325.00 included in Gross TP(B)',
};
const fixture=(overrides={},extraEvidence={})=>({
 parserId:'united_india_gcv_punjab_split_gst_native_pdf',
 checksPassed:18,warnings:[],commercialPremium:amounts,
 fields:Object.entries({...printed,...overrides}).map(([key,value])=>({
  key,value,evidence:extraEvidence[key]??evidence[key]??'Native PDF policy schedule'
 })),
});
test('Punjab Tata Signa source-certified 18/18 now passes canonical maker gate',()=>{
 assert.deepEqual(assessUiicGcvDirectConversion(fixture()),{eligible:true,reason:''});
});
test('same original layout with different policy number remains eligible',()=>{
 assert.equal(assessUiicGcvDirectConversion(fixture({policy_number:'2009003126P987654321'})).eligible,true);
});
test('BharatBenz remains separate, no cross-make mixing or identity relaxation',()=>{
 for(const overrides of [
  {vehicle_make:'Daimler India Commercial Vehicles Pvt. Ltd.'},
  {vehicle_model:'BHARATBENZ 2828C 6X4 BSVI'},
  {vehicle_fuel_type:'Petrol'},
  {vehicle_chassis_number:'INVALID'},
  {vehicle_engine_number:'INVALID'},
  {vehicle_registration_number:'HR02FG7723'},
  {cpa_premium:'0'},
  {vehicle_rto_name:'LUDHIANA'},
 ])assert.equal(assessUiicGcvDirectConversion(fixture(overrides)).eligible,false,JSON.stringify(overrides));
 assert.equal(assessUiicGcvDirectConversion(fixture({},{
  cpa_premium:'Unverified CPA from user'
 })).eligible,false);
});
test('parser must have full 18/18 and identical printed OD/TP and gross math',()=>{
 assert.equal(assessUiicGcvDirectConversion({...fixture(),checksPassed:17}).eligible,false);
 assert.equal(assessUiicGcvDirectConversion({...fixture(),commercialPremium:{...amounts,gross:68800}}).eligible,false);
});
