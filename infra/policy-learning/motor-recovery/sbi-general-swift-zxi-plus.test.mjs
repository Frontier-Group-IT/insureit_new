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
