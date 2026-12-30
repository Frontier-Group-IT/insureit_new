import test from "node:test";
import assert from "node:assert/strict";
import {mapAgentCNonMotorManualContract as map} from "../extensions/agent-c-non-motor-manual-contract.mjs";
const cpm=[
 "IFFCO - TOKIO GENERAL INSURANCE CO. LTD","Contractors Plant and Machinery - Policy Schedule",
 "Insured's name: SYNTHETIC CUSTOMER .","Policy No…………: 98765432",
 "Date of Issuance…………: 25/11/2026","Policy effective from 0 hrs 25/11/2026",
 "To MidNight 24/11/2027","Amount 14830.00 0.00 0.00 2669.40 0.00",
 "Total Tax ₹2669.4 Total Value ₹17499.4","Total Sum Insured 6850000",
 "Chassis Number SYNTHCHASSIS12345","Risk Location: ALL OVER INDIA"
].join("\n");
const flexi=[
 "IFFCO-TOKIO GENERAL INSURANCE CO. LTD",
 "IFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice",
 "Insured SYNTHETIC ORGANISATION PRIVATE LIMITED","Policy Number 12345678",
 "Policy Issuance Date 20/11/2026","Period of Insurance: From: 20/11/2026 To: 19/11/2027",
 "Plot No 123 Synthetic Street, New Delhi Location address",
 "Occupancy Contractors Plant and Machinery - At one location only",
 "Total Sum Insured 784,700.00","Net Premium (Rs.) /Taxable Value 816.49",
 "Total GST Amount (Rs.) 146.97 Total Premium Payable (Rs.) 963"
].join("\n");
const marine=[
 "IFFCO-TOKIO GENERAL INSURANCE CO. LTD","Marine Inland Specific Voyage Policy Schedule cum Tax Invoice",
 "SYNTHETIC TRANSPORT COMPANY Unique Case ID 112233","Client Name PVT LTD.",
 "Policy Number 22334455","Policy Inception Date 19/11/2026",
 "Expiry Till the End of the Voyage","Policy Issuance Date 19/11/2026",
 "Voyage From SYNTHETIC CITY ONE","Voyage To SYNTHETIC CITY TWO",
 "Mode of Transit Rail/Road","Consignment Value Markup (incidental) Value Total Sum Insured",
 "6,800,335.00 0.00 6,800,335","Premium 4,600.02 Stamp Duty 1.00",
 "Total GST Amount 828 Total Premium Payable 5,429"
].join("\n");
test("CPM matches manual creator shape but refuses missing authorized actor/customer/product",()=>{
 const x=map("PIR-261202-41FF80",[cpm]);
 assert.equal(x.ok,true);
 assert.equal(x.layout,"iffco_cpm");
 assert.equal(x.manualCreatorPayloadPreview.policy.sumInsured,"6850000.00");
 assert.equal(x.manualCreatorPayloadPreview.policy.netPremium,"14830.00");
 assert.equal(x.manualCreatorPayloadPreview.policy.grossPremium,"17499.40");
 assert.equal(x.manualCreatorPayloadPreview.risk.riskLocation,"ALL OVER INDIA");
 assert.equal(x.accounting.equationVerified,true);
 assert.equal(x.manualCreatorPayloadPreview.customer.phone,null);
 assert.equal(x.manualCreatorPayloadPreview.policy.insurerId,null);
 assert.equal(x.manualCreatorPayloadPreview.customerId,null);
 assert.equal(x.autoBookAllowed,false);
 assert.equal(x.manualCreatorWouldPassWithoutAuthorization,false);
});
test("Flexi printed -0.46 rounding is kept separate and remains canonical accounting hold",()=>{
 const x=map("PIR-261202-9A7F7D",[flexi]);
 assert.equal(x.ok,true);
 assert.equal(x.manualCreatorPayloadPreview.policy.netPremium,"816.49");
 assert.equal(x.manualCreatorPayloadPreview.policy.gstAmount,"146.97");
 assert.equal(x.manualCreatorPayloadPreview.policy.grossPremium,"963.00");
 assert.equal(x.accounting.payableRoundingPaise,-46);
 assert.equal(x.manualCreatorPayloadPreview.additional.roundingAdjustment,"-0.46");
 assert.ok(x.blockers.includes("payable_rounding_requires_canonical_accounting_rule"));
 assert.equal(x.autoBookAllowed,false);
});
test("Marine never receives fabricated calendar end date or automated booking path",()=>{
 const x=map("PIR-261202-26A988",[marine]);
 assert.equal(x.ok,true);
 assert.equal(x.manualCreatorPayloadPreview.policy.endDate,null);
 assert.equal(x.manualCreatorPayloadPreview.risk.eventExpiry,"end_of_voyage");
 assert.ok(x.blockers.includes("marine_event_expiry_manual_only"));
 assert.equal(x.canonicalBookingTestAllowed,false);
});
test("Cross-intake swap and Motor source refused before payload exists",()=>{
 assert.equal(map("PIR-261202-41FF80",[flexi]).ok,false);
 assert.equal(map("PIR-261202-9A7F7D",[cpm]).ok,false);
 assert.equal(map("PIR-261202-D95E82",[cpm]).ok,false);
});
