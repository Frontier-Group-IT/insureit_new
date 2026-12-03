import test from "node:test";
import assert from "node:assert/strict";
import {enrichAgentCSource} from "../extensions/agent-c-canonical-source-enrichment.mjs";
import {parseAgentCCanonicalSourcePages,parseAgentCNativePages} from "../extensions/agent-c-five-layout-native-source.mjs";
const base=(layout,fields={},premium={netPaise:10000,taxPaise:1800,stampPaise:0,roundingPaise:0,grossPaise:11800},motor={})=>({ok:true,layout,businessLine:["sompo_car","oriental_class_d"].includes(layout)?"motor":"non_motor",fields,premium,motor,autoBookAllowed:false});
const cpm="MACHINE Excavator\nYear of Manufacture 2026\nModel: JCB EXCAVATOR JCB215FM\nMachine Type: NEW\nSerial No: SYNTHSERIAL12345\nAmount 14830.00 0.00 0.00 2669.40 0.00";
const property="Plot No 21 Test Road Location address\nPlant & Machinery 784,700.00\nAdd on Covers\nNo items\nFire and Allied perils as per policy document Covered\nEarthquake (Fire and Shock) Covered\nTerrorism and Sabotage Damage Covered\nStorm, Cyclone, Typhoon, Tempest, Hurricane, Tornado, Tsunami, Flood and\nInundation Covered\nBase Premium (Rs.) 816.49\nAdd On Premium (Rs.) 0.00\nAmount (Rs.) 0.00 0.00 0.00 146.97";
const marine="Policy Type Inland Rail/Road\nCommodity Description 2 JCB 3DX PLUS LORRY NO-MP20HB8500\nNature of Packaging Container\nInvoice FCV/2627/ 001 19/11/2026\nBasis of Valuation Cost\nCover Terms Inland Transit Clause (A)\nExcess Applicable Value 0.5 5000\nAmount 0.00 0.00 0.00 828.00";
const sompo="Certificate of Insurance cum Policy Schedule\nWAGON R\nMA3JMTB1SN MARUTI 1.0 LXI 998 2022/06-12-2022 CNG 5\nL805438\n386000 0 0 0 0 386000\nBasic Own Damage 5279 Basic TP Premium 2094\nAdd: Bi-fuel/CNG/LPG Kit (IMT25) 264 TOTAL BASIC THIRD-PARTY PREMIUM\nAdd: Bi-fuel/CNG/LPG Kit (IMT25) 60\nGST 18% : CGST (9%) \"\" ; SGST (9%) \"\" ; IGST (18%) \"\" 1820";
const oriental="HR 30 W 6913 RTO Palwal 3105NH14A994123F SONALIKA DI 50 OPEN BODY 2760 2021 0 + 1 2893\nBS-IV DIESEL\nBASIC OD COVER 4,636.00\nLESS :SIP DISCOUNT 4,265.00\nADD :PA FOR OWNER DRIVER-GR36A 320.00\nADD :IGST 1,567.00\nSTAMP DUTY 0.50\nHypothecation Agreement with: TEST BANK";
test("all five return source evidence while keeping auto-booking forbidden",()=>{
 for(const [l,t] of Object.entries({iffco_cpm:cpm,iffco_flexi:property,iffco_marine:marine,sompo_car:sompo,oriental_class_d:oriental})){
  const fields=l==="iffco_cpm"?{equipmentSerial:"SYNTHSERIAL12345"}:l==="iffco_flexi"?{sumInsuredPaise:78470000}:l==="sompo_car"?{idvPaise:38600000}:{};
  const p={
    iffco_cpm:{netPaise:1483000,taxPaise:266940,stampPaise:0,roundingPaise:0,grossPaise:1749940},
    iffco_flexi:{netPaise:81649,taxPaise:14697,stampPaise:0,roundingPaise:-46,grossPaise:96300},
    iffco_marine:{netPaise:460002,taxPaise:82800,stampPaise:100,roundingPaise:-2,grossPaise:542900},
    sompo_car:{netPaise:1011300,taxPaise:182000,stampPaise:0,roundingPaise:0,grossPaise:1193300},
    oriental_class_d:{netPaise:870300,taxPaise:156700,stampPaise:0,roundingPaise:0,grossPaise:1027000}
  }[l];
  const v=enrichAgentCSource([t],base(l,fields,p));
  assert.equal(v.ok,true,l);assert.equal(v.autoBookAllowed,false);
  assert.equal(typeof v.sourceEvidence,"object");
 }
});
test("CPM serial, model and machine source-backed with page evidence",()=>{
 const v=enrichAgentCSource([cpm],base("iffco_cpm",{equipmentSerial:"SYNTHSERIAL12345"},
 {netPaise:1483000,taxPaise:266940,stampPaise:0,roundingPaise:0,grossPaise:1749940}));
 assert.equal(v.sourceRisk.equipmentSerial,"SYNTHSERIAL12345");
 assert.equal(v.sourceRisk.equipmentYear,"2026");
 assert.equal(v.sourceRisk.igstPaise,266940);
 assert.equal(v.sourceEvidence.equipmentSerial.page,1);
});
test("CPM conflicting serial rejects without default",()=>{
 const v=enrichAgentCSource([cpm],base("iffco_cpm",{equipmentSerial:"DIFFERENT"}));
 assert.equal(v.ok,false);assert.equal(v.reason,"equipment_serial_schedule_conflict");
});
test("property captures sum insured, cover flags, no addons and GST",()=>{
 const v=enrichAgentCSource([property],base("iffco_flexi",{sumInsuredPaise:78470000},
 {netPaise:81649,taxPaise:14697,stampPaise:0,roundingPaise:-46,grossPaise:96300}));
 assert.equal(v.sourceRisk.propertyItemSumInsuredPaise,78470000);
 assert.equal(v.sourceRisk.fireCover,"Covered");
 assert.equal(v.sourceRisk.addOnSelection,"No items");
 assert.equal(v.sourceTaxHeads.IGST,14697);
});
test("property coverage limit mismatch fails closed",()=>{
 const v=enrichAgentCSource([property],base("iffco_flexi",{sumInsuredPaise:1}));
 assert.equal(v.ok,false);assert.equal(v.reason,"property_item_limit_conflict");
});
test("Marine voyage event remains manual-only; cargo quantity and tax are source-bound",()=>{
 const v=enrichAgentCSource([marine],base("iffco_marine"));
 assert.equal(v.riskClassification.bookingDisposition,"manual_review_only");
 assert.equal(v.riskClassification.expiry.endDate,null);
 assert.equal(v.sourceRisk.cargoQuantity,"2");
 assert.equal(v.sourceRisk.igstPaise,82800);
});
test("Sompo zero CPA and unprinted tax heads remain explicit",()=>{
 const v=enrichAgentCSource([sompo],base("sompo_car",{idvPaise:38600000},
 {netPaise:1011300,taxPaise:182000,stampPaise:0,roundingPaise:0,grossPaise:1193300},{cpaPaise:0}));
 assert.equal(v.sourceRisk.make,"MARUTI");
 assert.equal(v.sourceRisk.basicTpPaise,209400);
 assert.equal(v.riskClassification.ownerDriverCPAExplicitZero,true);
 assert.equal(v.sourceTaxHeads,null);
 assert.ok(v.extractionIssues.includes("gst_heads_not_numeric_on_printed_sompo_schedule"));
});
test("Oriental printed stamp 50 paise not double-counted",()=>{
 const v=enrichAgentCSource([oriental],base("oriental_class_d",{}, {netPaise:870300,taxPaise:156700,stampPaise:0,roundingPaise:0,grossPaise:1027000}));
 assert.equal(v.sourceRisk.stampPrintedPaise,50);
 assert.equal(v.sourceRisk.manufacturer,"SONALIKA");
 assert.equal(v.sourceTaxHeads.IGST,156700);
 assert.equal(v.riskClassification.printedStampIncludedInGross,false);
});
test("financial source mismatch is reported not treated as verified",()=>{
 const v=enrichAgentCSource([oriental],base("oriental_class_d",{}, {netPaise:900000,taxPaise:200000,stampPaise:0,roundingPaise:0,grossPaise:1100000}));
 assert.ok(v.extractionIssues.includes("source_tax_total_mismatch"));
 assert.equal(v.autoBookAllowed,false);
});
test("source enrichment never rescues a failed original extraction",()=>{
 const v=enrichAgentCSource([cpm],{ok:false,layout:"iffco_cpm",reason:"missing"});
 assert.equal(v.ok,false);
});
test("old native and new additive entrypoints coexist",()=>{
 assert.equal(typeof parseAgentCNativePages,"function");
 assert.equal(typeof parseAgentCCanonicalSourcePages,"function");
 const v=parseAgentCCanonicalSourcePages(["unsupported"]);
 assert.equal(v.ok,false);assert.equal(v.autoBookAllowed,false);
});

test("CPM source optional limits, engine and financier survive exact monetary mapping",()=>{
 const extra="\nEngine No: 95000000\nHypothecation: 11111111 - SYNTHETIC BANK LIMITED\nBASIC_COVER - 68,50,000.00\nSTFI - 68,50,000.00\nEARTHQUAKE - 68,50,000.00\nFLOATER_COVER - 68,50,000.00\nTHIRD_PARTY_LIABILITY - 6,85,000.00\nOWNER_SURROUNDING_PROPERTY - 6,85,000.00\nCLEARANCE_REMOVAL_OF_DEBRIS - 6,85,000.00";
 const v=enrichAgentCSource([cpm+extra],base("iffco_cpm",{equipmentSerial:"SYNTHSERIAL12345"},
 {netPaise:1483000,taxPaise:266940,stampPaise:0,roundingPaise:0,grossPaise:1749940}));
 assert.equal(v.sourceRisk.equipmentEngineNumber,"95000000");
 assert.equal(v.sourceRisk.floaterCoverLimitPaise,685000000);
 assert.equal(v.sourceRisk.basicCoverLimitPaise,685000000);
 assert.equal(v.sourceRisk.stfiCoverLimitPaise,685000000);
 assert.equal(v.sourceRisk.earthquakeCoverLimitPaise,685000000);
 assert.equal(v.sourceRisk.thirdPartyLiabilityLimitPaise,68500000);
 assert.equal(v.canonicalReviewDraft.businessLine,"non_motor");
 assert.equal(v.canonicalReviewDraft.insured.verifiedContactNumber,null);
 assert.equal(v.canonicalReviewDraft.provenance.currentProductionPdfHashVerified,false);
});
test("CPM taxable net conflict causes explicit extraction failure",()=>{
 const v=enrichAgentCSource([cpm],base("iffco_cpm",{equipmentSerial:"SYNTHSERIAL12345"},
 {netPaise:5000,taxPaise:266940,stampPaise:0,roundingPaise:0,grossPaise:271940}));
 assert.equal(v.ok,false);
 assert.equal(v.reason,"source_taxable_value_mismatch");
});
test("marine canonical term remains voyage_event and cannot become a calendar date",()=>{
 const v=enrichAgentCSource([marine],base("iffco_marine"));
 assert.deepEqual(v.canonicalReviewDraft.policy.expiry,{kind:"voyage_event",endDate:null});
 assert.equal(v.canonicalReviewDraft.autoBookAllowed,false);
 assert.ok(v.canonicalExternalBlockers.includes("marine_manual_review_release_restriction"));
});
test("Sompo printed named add-on reconciliation is never guessed",()=>{
 const extra="\nDepreciation Plan A IRDAN134RP0004V03200708 0 2123\nCost Of Consumables IRDAN134RP0004V03200708 0 243";
 const v=enrichAgentCSource([sompo+extra],base("sompo_car",{idvPaise:38600000},
 {netPaise:1011300,taxPaise:182000,stampPaise:0,roundingPaise:0,grossPaise:1193300},
 {odPaise:790900,tpPaise:220400,cpaPaise:0,addOnsPaise:236600}));
 assert.equal(v.sourceRisk.depreciationAddOnPaise,212300);
 assert.equal(v.sourceRisk.consumablesAddOnPaise,24300);
 assert.equal(v.canonicalReviewDraft.motor.cpaPaise,0);
 assert.equal(v.canonicalReviewDraft.policy.taxHeads,null);
});
test("source-detected Sompo add-on conflict rejects candidate without booking",()=>{
 const extra="\nDepreciation Plan A IRDAN134RP0004V03200708 0 3000\nCost Of Consumables IRDAN134RP0004V03200708 0 243";
 const v=enrichAgentCSource([sompo+extra],base("sompo_car",{idvPaise:38600000},
 {netPaise:1011300,taxPaise:182000,stampPaise:0,roundingPaise:0,grossPaise:1193300},
 {odPaise:790900,tpPaise:220400,cpaPaise:0,addOnsPaise:236600}));
 assert.equal(v.ok,false);
 assert.equal(v.reason,"source_sompo_od_addon_mismatch");
});
test("Oriental returns individual IGST without inventing unknown tax heads",()=>{
 const v=enrichAgentCSource([oriental],base("oriental_class_d"));
 assert.equal(v.sourceTaxHeads.IGST,156700);
 assert.equal(v.sourceTaxHeads.CGST,null);
 assert.equal(v.sourceTaxHeads.SGST,null);
 assert.equal(v.canonicalReviewDraft.motor.vehicleClass,null);
 assert.equal(v.canonicalReviewDraft.autoBookAllowed,false);
});
