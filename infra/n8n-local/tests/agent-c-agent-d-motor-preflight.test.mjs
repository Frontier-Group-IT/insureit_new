import test from "node:test";
import assert from "node:assert/strict";
import {mapAgentCToAgentDMotorPreflight as map} from "../extensions/agent-c-agent-d-motor-preflight.mjs";
const sompo=[
 "UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED","Dear Synthetic Insured","Welcome.",
 "Certificate of Insurance cum Policy Schedule",
 "PRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY ; POLICY NUMBER: AVO/2311/20159999",
 "POLICY / INVOICE ISSUED DATE 02-12-2026",
 "PERIOD OF INSURANCE FROM 00:00:00 OF 06/12/2026 TO MIDNIGHT OF 05/12/2027",
 "UP16DN9999 K10CNC210414 MA3JMTB1SN MARUTI",
 "L805438","386000 0 0 0 0 386000",
 "NET OWN DAMAGE PREMIUM (B+C) = I 7909",
 "NET LIABILITY PREMIUM (A+B) = II 2204",
 "TOTAL PACKAGE PREMIUM (I+II) 10113",
 "Compulsory PA Cover for Owner Driver under Section III, SI Rs.15 Lacs 0",
 "Add: TOTAL ADD-ON PREMIUM (C) 2366 GST 18% : CGST (9%) ; SGST (9%) ; IGST (18%) 1820",
 "TOTAL POLICY PREMIUM 11933",
 "WAGON R","MA3JMTB1SN MARUTI 1.0 LXI 998 2022/06-12-2022 CNG K 5",
 "Basic Own Damage 5279 Basic TP Premium 2094",
 "Add: Bi-fuel/CNG/LPG Kit (IMT25) 264 TOTAL BASIC THIRD-PARTY PREMIUM",
 "Add: Bi-fuel/CNG/LPG Kit (IMT25) 60"
].join("\n");
const oriental=[
 "The Oriental Insurance Company Limited","MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE",
 "MISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C",
 "Policy No : 271702/31/2027/9999",
 "Insured's Name : SYNTHETIC CUSTOMER (GSTIN:0)",
 "Period of Insurance : FROM 17:54 ON 01/12/2026 TO MIDNIGHT OF 30/11/2027",
 "Collection No & Dt : CC 123 - 01/12/2026",
 "HR 30 W 6913 RTO Palwal 3105NH14A994123F SONALIKA DI 50 OPEN BODY 2760 2021 0 + 1 2893",
 "29 BS-IV DIESEL","BXADR999426S3","3,80,000 3,80,000",
 "SCHEDULE OF PREMIUM","BASIC OD COVER 4,636.00 ADD :BASIC TP COVER 7,267.00",
 "ADD :PA FOR OWNER DRIVER-GR36A 320.00",
 "ADD :IMT23-COVERAGE FOR IMT 21 695.40 ADD :LL-PAID DRIVER, 50.00 EXCLUSIONS",
 "LESS :SIP DISCOUNT 4,265.00 TP TOTAL 7,637.00",
 "OD TOTAL 1,066.00 TOTAL PREMIUM 8,703.00",
 "MOTOR TOTAL OD 1,066.00 ADD :IGST 1,567.00",
 "STAMP DUTY 0.50","TOTAL AMOUNT 10,270.00",
 "Deductibles under Section-I"
].join("\n");
test("Sompo source yields exact D product and money with total-only GST, no invented tax split",()=>{
 const x=map("PIR-261202-D95E82",[sompo]);
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.dPreflight.verifiedProduct,"sompo_private_car");
 assert.equal(x.dPreflight.businessLine,"Motor");
 assert.equal(x.dPreflight.money.netPaise,1011300);
 assert.equal(x.dPreflight.money.taxPaise,182000);
 assert.equal(x.dPreflight.money.grossPaise,1193300);
 assert.equal(x.sourceFields.cpaPaise,0);
 assert.equal(x.sourceFields.printedGSTHeads,null);
 assert.equal(x.taxBasis,"total_only_heads_blank");
 assert.equal(x.dPreflight.money.taxBasisVerified,false);
 assert.equal(x.dPreflight.actorAuthorized,false);
 assert.equal(x.canonicalFinalizerAuthorized,false);
 assert.ok(x.blockingRequirements.includes("sompo_tax_head_allocation_requires_authorized_rule"));
});
test("Oriental preserves IDV/Class D and excludes printed stamp from payable",()=>{
 const x=map("PIR-261202-C18AE5",[oriental]);
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.dPreflight.verifiedProduct,"oriental_class_d");
 assert.equal(x.sourceFields.vehicleIDVPaise,38000000);
 assert.equal(x.dPreflight.money.netPaise,870300);
 assert.equal(x.dPreflight.money.taxPaise,156700);
 assert.equal(x.dPreflight.money.stampPaise,0);
 assert.equal(x.sourceFields.printedStampPaise,50);
 assert.equal(x.sourceFields.printedGSTHeads.IGST,156700);
 assert.ok(x.blockingRequirements.includes("oriental_motor_product_class_master_not_resolved"));
 assert.equal(x.autoBookAllowed,false);
});
test("Cross-policy source swaps fail without privileged state",()=>{
 assert.equal(map("PIR-261202-D95E82",[oriental]).ok,false);
 assert.equal(map("PIR-261202-C18AE5",[sompo]).ok,false);
 assert.equal(map("PIR-261202-26A988",[sompo]).ok,false);
});
test("Tampered source financial total cannot become a valid Motor candidate",()=>{
 assert.equal(map("PIR-261202-D95E82",[sompo.replace("11933","12000")]).ok,false);
});


test("actual n8n PDF extraction wrapping MARUTI / WAGON R / 1.0 LXI remains fully mapped",()=>{
 const wrapped=sompo.replace("WAGON R\nMA3JMTB1SN MARUTI 1.0 LXI 998 2022/06-12-2022 CNG K 5",
 "MARUTI\nWAGON R\n1.0 LXI\nCNG\n998 2022/06-12-2022 CNG\nHATCHBAC\nK\n5");
 const x=map("PIR-261202-D95E82",[wrapped]);
 assert.equal(x.ok,true,JSON.stringify(x.blockingRequirements));
 assert.equal(x.sourceFields.vehicleMake,"MARUTI");
 assert.equal(x.sourceFields.vehicleModel,"WAGON R");
 assert.equal(x.dPreflight.money.netPaise,1011300);
 assert.equal(x.dPreflight.money.grossPaise,1193300);
 assert.equal(x.taxBasis,"total_only_heads_blank");
 assert.equal(x.dPreflight.sourceCertified,false);
});


test("real Sompo proposal page 4 seating proof is recovered with exact page index", async()=>{
 const {parseAgentCCanonicalSourcePages}=await import("../extensions/agent-c-five-layout-native-source.mjs");
 const pages=[sompo,"Page 2 continuation","Page 3 terms",
  "PROPOSAL FORM CUM TRANSCRIPTION LETTER\nSEATING CAPACITY 5\n",
  "Page 5 terms"];
 const parsed=parseAgentCCanonicalSourcePages(pages);
 assert.equal(parsed.ok,true);
 assert.equal(parsed.sourceRisk.seatingCapacity,"5");
 assert.equal(parsed.sourceEvidence.seatingCapacity.page,4);
 const c=map("PIR-261202-D95E82",pages);
 assert.equal(c.ok,true);
 assert.equal(c.canonicalFinalizerAuthorized,false);
 assert.equal(c.taxBasis,"total_only_heads_blank");
});
