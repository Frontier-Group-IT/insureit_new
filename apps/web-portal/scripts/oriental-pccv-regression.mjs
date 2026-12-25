import assert from "node:assert/strict";
import {assessStandardCommercialDirectConversion as assess} from "../lib/policy-commercial-direct-eligibility.ts";

const values={
  insured_name:"Test", policy_number:"TEST", insurer_name:"The Oriental Insurance Company Limited",
  policy_issuance_date:"2026-12-24", policy_start_date:"2026-12-31", policy_end_date:"2027-12-30",
  third_party_start_date:"2026-12-31", third_party_end_date:"2027-12-30",
  vehicle_class:"Passenger Carrying Vehicle", policy_product:"Passenger Carrying Vehicle Package",
  vehicle_make:"Hyundai", vehicle_model:"AURA 1.2 MT CNG S", vehicle_fuel_type:"CNG",
  vehicle_manufacturing_year:"2024", vehicle_registration_status:"registered",
  vehicle_registration_number:"HR01AA1111", vehicle_capacity:"5",
  vehicle_chassis_number:"X".repeat(17),vehicle_engine_number:"TEST12345678",
  idv:"650000",od_premium:"6963",tp_premium:"12282",cpa_premium:"320",
};
const fields=Object.entries(values).map(([key,value])=>({key,value,
  evidence:key==="policy_issuance_date"?"Oriental PCCV verified CMS signing day":""}));
const source={parserId:"oriental_pccv_native_pdf",checksPassed:20,warnings:[],fields,
  commercialPremium:{od:6963,tp:12282,net:19245,gst:3464,gross:22709}};
assert(assess(source).eligible);
for(const change of [{checksPassed:19},{warnings:["review"]},{fields:[...fields,fields[0]]},
  {fields:fields.map(f=>({...f,evidence:""}))},
  {commercialPremium:{...source.commercialPremium,tp:11962}},
  ...["vehicle_capacity","cpa_premium","policy_issuance_date","vehicle_class"].map(key=>({
    fields:fields.map(f=>f.key===key?{...f,value:"0"}:f)
  }))]) assert(!assess({...source,...change}).eligible);
