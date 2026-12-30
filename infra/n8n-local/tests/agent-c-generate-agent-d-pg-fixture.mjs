/**
 * Disposable PG bridge only. The source text here is EXPLICITLY SYNTHETIC,
 * with genuine CPM/Flexi numeric accounting vectors but fake insured identity.
 * These values are parsed by Agent C and then used to seed Agent D's existing
 * real SQL certification+atomic booking fixture on an isolated PostgreSQL 16
 * service. Never use this artifact for production source certification.
 */
import {mapAgentCToAgentDNonMotorEvidence} from "../extensions/agent-c-agent-d-nonmotor-evidence.mjs";
const cpm=[
 "IFFCO - TOKIO GENERAL INSURANCE CO. LTD",
 "Contractors Plant and Machinery - Policy Schedule",
 "Insured's name: SYNTHETIC CUSTOMER .",
 "Policy No…………: 98765432",
 "Date of Issuance…………: 25/11/2026",
 "Policy effective from 0 hrs 25/11/2026",
 "To MidNight 24/11/2027",
 "Premises/Project Site:","States: ALL",
 "Risk Location: ALL OVER INDIA",
 "MACHINE Excavator","Year of Manufacture 2026",
 "Model: JCB EXCAVATOR JCB215FM","Machine Type: NEW",
 "Engine No: SYNTHENGINE1234","Serial No: SYNTHCHASSIS12345",
 "Amount 14830.00 0.00 0.00 2669.40 0.00",
 "Total Tax ₹2669.4 Total Value ₹17499.4",
 "Total Sum Insured 6850000","Chassis Number SYNTHCHASSIS12345"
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
const target=[
 ["PIR-261202-41FF80",cpm,"iffco_cpm"],
 ["PIR-261202-9A7F7D",flexi,"iffco_flexi"]
];
const cases={};
for(const [id,source,product]of target){
 const parsed=mapAgentCToAgentDNonMotorEvidence(id,[source],{todayISO:"2026-12-03"});
 if(!parsed.ok||parsed.layout!==product||!parsed.moneySourceReconciled||
    parsed.agentDSqlCompatibilityHolds.length>0)
  throw new Error("Agent C parsed source fixture not compatible with Agent D: "+id);
 const c=parsed.sourceEvidenceCandidate;
 if(!Number.isSafeInteger(c.sum_insured_paise)||c.sum_insured_paise<=0)
  throw new Error("source sum insured missing "+id);
 if(!Number.isSafeInteger(c.net_paise)||!Number.isSafeInteger(c.igst_paise)||
    !Number.isSafeInteger(c.rounding_paise)||!Number.isSafeInteger(c.gross_paise)||
    c.net_paise+c.igst_paise+c.rounding_paise!==c.gross_paise)
  throw new Error("source accounting mismatch "+id);
 cases[product]={
  issuance_date:c.issuance_date,sum_insured_paise:c.sum_insured_paise,
  net_paise:c.net_paise,igst_paise:c.igst_paise,
  rounding_paise:c.rounding_paise,gross_paise:c.gross_paise,
  risk:c.risk,syntheticFixtureOnly:true,protectedSourceCertified:false,
  originalPdfBinaryVerified:false
 };
}
process.stdout.write(JSON.stringify({
 generatedBy:"Agent C source parser → Agent D existing atomic fixture",
 nonProductionOnly:true,syntheticIdentities:true,
 realCurrentPdfSourceCertified:false,caseData:cases
})+"\n");
