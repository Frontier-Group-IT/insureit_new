import test from "node:test";
import assert from "node:assert/strict";
import {hasSbiSwiftZxiPlusSource as swift} from "./sbi-general-swift-zxi-plus.mjs";
const issuer="SBI General Insurance Company Limited\nYOUR VEHICLE DETAILS\n";
const other="Registration Number UK14H9128\nYear of Manufacture 2021\n";
const make="Vehicle Make Maruti Suzuki\nVehicle Model Swift\nVehicle Variant Zxi +\n";
test("exact labelled Maruti Suzuki Swift Zxi plus 2026 source is recognized",()=>{
 assert.equal(swift(issuer+other+make+"Fuel Petrol\nCubic Capacity 1197\n"),true);
 assert.equal(swift(issuer+other+"Vehicle Make  Maruti Suzuki Vehicle Model Swift Vehicle Variant Zxi+ Fuel Petrol"),true);
});
test("model variation, different variant, or other insurer is not trained automatically",()=>{
 assert.equal(swift(issuer+other+make.replace("Zxi +","Zxi")),false);
 assert.equal(swift(issuer+other+make.replace("Zxi +","Vxi +")),false);
 assert.equal(swift(issuer+other+make.replace("Swift","Vitara Brezza")),false);
 assert.equal(swift(issuer.replace("SBI General","OTHER GENERAL")+other+make),false);
});
test("generic mention, missing vehicle heading and duplicate model rows fail closed",()=>{
 assert.equal(swift(issuer+other+"Marketing material mentions Swift Zxi+"),false);
 assert.equal(swift(issuer.replace("YOUR VEHICLE DETAILS","POLICY TERMS")+other+make),false);
 assert.equal(swift(issuer+other+make+make),false);
 assert.equal(swift(null),false);
});


// Canonical eligibility must use independently verified SBI fields, not a
// hardcoded Intake ID, parser bypass or a guessed variant/engine capacity.
import {assessProductVariantDirectConversion} from "../../../apps/web-portal/lib/policy-product-variant-direct-eligibility.ts";
function swiftEligibility(){
  const values={
    policy_number:"123456789012345",insurer_name:"SBI General Insurance Company Limited",
    insured_name:"TEST INSURED",policy_product:"Package",
    policy_issuance_date:"2026-11-15",policy_start_date:"2026-11-15",policy_end_date:"2027-11-14",
    vehicle_registration_number:"HR24T2059",vehicle_registration_status:"registered",
    vehicle_class:"Private Car",vehicle_make:"MARUTI",vehicle_model:"SWIFT ZXI +",
    vehicle_fuel_type:"Petrol",vehicle_manufacturing_year:"2021",vehicle_capacity:"1197",
    vehicle_chassis_number:"MA3EJKD1S00654321",vehicle_engine_number:"D13A8765432190",
    idv:"500000",od_premium:"1000",tp_premium:"2000",cpa_premium:"375",
  };
  const evidence={
    vehicle_make:"Native PDF: Vehicle Make Model & Variant",
    vehicle_model:"Native PDF: Vehicle Make Model & Variant",
    vehicle_capacity:"Native PDF: CC",
    vehicle_manufacturing_year:"Native PDF: Year of Manufacture",
    vehicle_fuel_type:"Native PDF: Fuel",
  };
  return {
    parserId:"sbi_general_private_car_package_native_pdf",checksPassed:20,warnings:[],
    fields:Object.entries(values).map(([key,value])=>({key,value,evidence:evidence[key]??"Native PDF: verified field"})),
    commercialPremium:{od:1000,tp:2000,cpa:375,net:3375,gst:607.5,gross:3982.5,
      odBasic:1000,ncbPercent:20,ncbDiscount:200,odBasicAfterNcb:800,addOn:200},
  };
}
test("source-certified SBI SWIFT ZXI + uses the existing 20-check strict product preflight",()=>{
  const source=swiftEligibility();
  assert.deepEqual(assessProductVariantDirectConversion(source),{eligible:true,reason:""});
  for(const year of ["2018","2025"]){
    const version=swiftEligibility();
    version.fields.find(x=>x.key==="vehicle_manufacturing_year").value=year;
    assert.equal(assessProductVariantDirectConversion(version).eligible,true);
  }
});
test("SBI SWIFT variant rejects source mismatch, wrong fuel/CC, other parser and premium conflict",()=>{
  const cases=[
    x=>x.fields.find(f=>f.key==="vehicle_model").value="SWIFT VXI +",
    x=>x.fields.find(f=>f.key==="vehicle_model").value="SWIFT ZXI",
    x=>x.fields.find(f=>f.key==="vehicle_capacity").value="1297",
    x=>x.fields.find(f=>f.key==="vehicle_fuel_type").value="Diesel",
    x=>x.fields.find(f=>f.key==="vehicle_make").value="HONDA",
    x=>x.fields.find(f=>f.key==="vehicle_model").evidence="Guessed from model",
    x=>x.fields.find(f=>f.key==="vehicle_capacity").evidence="Seller description",
    x=>x.fields.find(f=>f.key==="vehicle_manufacturing_year").value="2010",
    x=>x.checksPassed=19,
    x=>x.warnings.push("Premium review required"),
    x=>x.commercialPremium.gst=500,
    x=>x.commercialPremium.cpa=0,
    x=>x.parserId="iffco_tokio_cv_native_pdf",
  ];
  for(const edit of cases){
    const source=swiftEligibility();edit(source);
    assert.equal(assessProductVariantDirectConversion(source).eligible,false,String(edit));
  }
});
