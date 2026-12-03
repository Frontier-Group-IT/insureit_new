import test from "node:test";
import assert from "node:assert/strict";
import {mapAgentCToAgentDNonMotorEvidence as toD} from "../extensions/agent-c-agent-d-nonmotor-evidence.mjs";

const cpm=[
 "IFFCO - TOKIO GENERAL INSURANCE CO. LTD",
 "Contractors Plant and Machinery - Policy Schedule",
 "Insured's name: SYNTHETIC CUSTOMER .",
 "Policy No…………: 98765432",
 "Date of Issuance…………: 25/11/2026",
 "Policy effective from 0 hrs 25/11/2026",
 "To MidNight 24/11/2027",
 "Premises/Project Site:",
 "States: ALL",
 "Risk Location: ALL OVER INDIA",
 "MACHINE Excavator",
 "Year of Manufacture 2026",
 "Model: JCB EXCAVATOR JCB215FM",
 "Machine Type: NEW",
 "Engine No: SYNTHENGINE1234",
 "Serial No: SYNTHCHASSIS12345",
 "Amount 14830.00 0.00 0.00 2669.40 0.00",
 "Total Tax ₹2669.4 Total Value ₹17499.4",
 "Total Sum Insured 6850000",
 "Chassis Number SYNTHCHASSIS12345"
].join("\n");
const flexi=[
 "IFFCO-TOKIO GENERAL INSURANCE CO. LTD",
 "IFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice",
 "Insured SYNTHETIC ORGANISATION PRIVATE LIMITED",
 "Policy Number 12345678",
 "Policy Issuance Date 20/11/2026",
 "Period of Insurance: From: 20/11/2026 To: 19/11/2027",
 "Plot No 123 Synthetic Street, New Delhi Location address",
 "Occupancy Contractors Plant and Machinery - At one location only",
 "Plant & Machinery 784,700.00",
 "Total Sum Insured 784,700.00",
 "Net Premium (Rs.) /Taxable Value 816.49",
 "Total GST Amount (Rs.) 146.97 Total Premium Payable (Rs.) 963"
].join("\n");
test("CPM D source payload derives exact paise/risk and identifies absent project name",()=>{
 const x=toD("PIR-261202-41FF80",[cpm],{todayISO:"2026-12-03"});
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.sourceOnly,true);
 assert.equal(x.sourceEvidenceCandidate.product_key,"iffco_cpm");
 assert.equal(x.sourceEvidenceCandidate.net_paise,1483000);
 assert.equal(x.sourceEvidenceCandidate.igst_paise,266940);
 assert.equal(x.sourceEvidenceCandidate.gross_paise,1749940);
 assert.equal(x.sourceEvidenceCandidate.risk.equipmentSerial,"SYNTHCHASSIS12345");
 assert.equal(x.sourceEvidenceCandidate.risk.projectName,null);
 assert.equal(x.sourceEvidenceCandidate.risk.machineType,"Excavator");
 assert.equal(x.moneySourceReconciled,true);
 assert.deepEqual(x.agentDSqlCompatibilityHolds,[
  "agent_d_current_month_only_issuance_gate_rejects_original"
 ]);
 assert.equal(x.sourceEvidenceCandidate.customer_id,null);
 assert.equal(x.certifiedForDatabaseInsert,false);
 assert.equal(x.autoBookAllowed,false);
});
test("CPM explicit project site is used, not a synthetic model substitution",()=>{
 const pdf=cpm.replace("Premises/Project Site:","Premises/Project Site: SOURCE-SUPPORTED PROJECT NAME");
 const x=toD("PIR-261202-41FF80",[pdf],{todayISO:"2026-11-30"});
 assert.equal(x.ok,true);
 assert.equal(x.sourceEvidenceCandidate.risk.projectName,"SOURCE-SUPPORTED PROJECT NAME");
 assert.equal(x.sourceEvidenceCandidate.risk.machineType,"Excavator");
 assert.deepEqual(x.agentDSqlCompatibilityHolds,[]);
});
test("Flexi source shows exact -46 paise, explicitly rejects D's unrounded check",()=>{
 const x=toD("PIR-261202-9A7F7D",[flexi],{todayISO:"2026-12-03"});
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.sourceEvidenceCandidate.sum_insured_paise,78470000);
 assert.equal(x.sourceEvidenceCandidate.net_paise,81649);
 assert.equal(x.sourceEvidenceCandidate.igst_paise,14697);
 assert.equal(x.sourceEvidenceCandidate.rounding_paise,-46);
 assert.equal(x.sourceEvidenceCandidate.gross_paise,96300);
 assert.equal(x.moneySourceReconciled,true);
 assert.deepEqual(x.agentDSqlCompatibilityHolds,[
  "agent_d_current_month_only_issuance_gate_rejects_original"
 ]);
 assert.equal(x.sourceEvidenceCandidate.risk.riskPremises!==null,true);
 assert.equal(x.sourceEvidenceCandidate.risk.occupancy!==null,true);
 assert.equal(x.certifiedForDatabaseInsert,false);
});
test("Wrong insurer/product source cannot be forged into D-certified envelope",()=>{
 assert.equal(toD("PIR-261202-41FF80",[flexi]).ok,false);
 assert.equal(toD("PIR-261202-9A7F7D",[cpm]).ok,false);
 assert.equal(toD("PIR-261202-26A988",[cpm]).ok,false);
});
test("Financial tampering and incomplete PDF risk evidence fail closed",()=>{
 const tampered=flexi.replace("816.49","916.49");
 assert.equal(toD("PIR-261202-9A7F7D",[tampered]).ok,false);
 assert.equal(toD("PIR-261202-41FF80",[]).ok,false);
});
