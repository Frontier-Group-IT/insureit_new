import assert from "node:assert/strict";
import {certifyUiicPcvPremiumSource,assessUiicPcvDirectConversion} from "../lib/policy-uiic-pcv-source.ts";
const printed={od:2972,tp:23538,net:26510,gst:4772,gross:31282,cpa:325,
  odBasic:1635.74,odAddOnSubtotal:1335.85,odTyreCover:245.36,odNilDep:1090.49,
  tpBasic:14343,paidDriver:100,passengerLiability:8770,stampDuty:1};
const base={
 policy_number:"2230003126P114659125",insured_name:"MR TEST INSURED",
 policy_issuance_date:"2026-12-19",policy_start_date:"2026-12-19",policy_end_date:"2027-12-18",
 third_party_start_date:"2026-12-19",third_party_end_date:"2027-12-18",
 insurer_name:"United India Insurance Company Limited",
 policy_product:"Passenger Carrying Vehicle Package",vehicle_class:"Passenger Carrying Vehicle",
 vehicle_make:"Tata Motors",vehicle_model:"MAGIC EXPRESS PETROL 9+D MAXI CAB (LPV)",
 vehicle_fuel_type:"Petrol",vehicle_manufacturing_year:"2026",vehicle_capacity:"694",
 vehicle_engine_number:"275MPFI03GTXZ66838",vehicle_chassis_number:"MAT558005TVK52669",
 vehicle_registration_number:"NEW",vehicle_registration_status:"registration_pending",
 vehicle_rto_name:"DINDORI",idv:"637376",od_premium:"2972",tp_premium:"23538",cpa_premium:"325"
};
const fields=Object.entries(base).map(([key,value])=>({key,value,evidence:
 ["vehicle_registration_number","vehicle_registration_status"].includes(key)
 ? "UIIC PCV original PDF vehicle schedule: printed NEW registration"
 :key==="cpa_premium"
 ? "UIIC PCV original PDF Compulsory PA for Owner Driver: 325.00 included in Gross TP(B)"
 :key==="vehicle_rto_name"
 ? "UIIC PCV original PDF Registration Authority: MP52 DINDORI INDIA"
 : "Native PDF policy schedule"}));
const canonical=certifyUiicPcvPremiumSource(printed,fields);
assert.deepEqual(canonical,{od:"1636.15",tp:"23213",addOnPremium:"1335.85",cpa:"325",cpaOpted:"Yes"});
const correct={parserId:"united_india_pcv_package_native_pdf",checksPassed:18,warnings:[],
 fields,commercialPremium:printed,candidateCanonicalPremium:canonical};
assert.equal(assessUiicPcvDirectConversion(correct).eligible,true);
const clone=x=>structuredClone(x);
for(const mut of [
 x=>x.commercialPremium.tp=23537,
 x=>x.commercialPremium.odTyreCover=245.00,
 x=>x.commercialPremium.passengerLiability=8760,
 x=>x.commercialPremium.cpa=0,
 x=>x.commercialPremium.stampDuty=0,
 x=>x.commercialPremium.gst=4773,
 x=>x.commercialPremium.od=2973,
 x=>x.candidateCanonicalPremium.tp="23538",
 x=>x.fields.find(f=>f.key==="cpa_premium").evidence="unverified",
 x=>x.fields.find(f=>f.key==="vehicle_registration_number").value="MP52AB1234",
 x=>x.fields.find(f=>f.key==="vehicle_fuel_type").value="Diesel",
 x=>x.fields.find(f=>f.key==="vehicle_model").value="Unverified model",
 x=>x.fields.find(f=>f.key==="vehicle_chassis_number").value="BADCHASSIS",
 x=>x.fields.push({...x.fields[0]}),
 x=>x.checksPassed=17,
]){const test=clone(correct);mut(test);assert.equal(assessUiicPcvDirectConversion(test).eligible,false);}
assert.equal(assessUiicPcvDirectConversion({...correct,parserId:"united_india_gcv_native_pdf"}).eligible,false);
console.log("UIIC original PCV Magic Express source, rounded OD, CPA, liabilities, and tamper guards passed");
