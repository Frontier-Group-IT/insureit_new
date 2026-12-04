import test from "node:test";
import assert from "node:assert/strict";
import {scopeCurrentUiicGcvReplacementCertificate as scope} from "./uiic-replacement-certificate-scope.mjs";

const policy="2230003126P123456789";
const filler=("Vehicle certificate clauses. ").repeat(24);
function source(opts={}){
 const p=opts.endorsementPolicy??policy;
 const c=opts.currentPolicy??policy;
 const first=opts.firstIssuer??"UNITED INDIA INSURANCE COMPANY LIMITED";
 const second=opts.currentIssuer??"UNITED INDIA INSURANCE COMPANY LIMITED";
 const replacement=opts.replacementText??"REPLACEMENT OF VEHICLE";
 const end=opts.endorsementLabel??"ENDORSEMENT SCHEDULE";
 const header=opts.currentHeader??"CERTIFICATE OF INSURANCE\nMOTOR INSURANCE - GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE";
 const footer=opts.financialSchedule??"Gross OD(A) 3,219.00\nGross TP(B) 16,474.00\nTOTAL PAYABLE PREMIUM 21,151.00\nStamp Duty 1.00\n";
 return first+"\n"+end+"\n"+replacement+"\nPolicy Number "+p+"\n"+filler+
  "\nEndorsement Premium: 0.00\nStamp Duty: 0.00\nTotal (Rounded Off): 0.00\n"+
  second+"\n"+header+"\nPolicy No. "+c+"\nPremium: 19,693.00\nIGST-Others(18%): 656.00\n"+
  "IGST-Basic TP(5%): 802.00\nStamp Duty: 1.00\nTotal(Rounded Off): 21,151.00\n"+footer+filler;
}
test("scope only matching current certificate and exclude initial zero endorsement accounting",()=>{
 const result=scope(source());
 assert.ok(result?.startsWith("CERTIFICATE OF INSURANCE"));
 assert.match(result,/TOTAL PAYABLE PREMIUM 21,151\.00/);
 assert.doesNotMatch(result,/Endorsement Premium:\s*0\.00/);
 assert.doesNotMatch(result,/Total \(Rounded Off\): 0\.00/);
});
test("mismatched original policy is a canonical hold, not a source override",()=>{
 assert.equal(scope(source({endorsementPolicy:"2230003126P987654321"})),null);
 assert.equal(scope(source({currentPolicy:"2230003126P987654321"})),null);
});
test("non-replacement, non-UIIC, or missing schedule cannot scope",()=>{
 assert.equal(scope(source({replacementText:"Vehicle inspection"})),null);
 assert.equal(scope(source({firstIssuer:"SOME OTHER INSURER"})),null);
 assert.equal(scope(source({currentIssuer:"SOME OTHER INSURER"})),null);
 assert.equal(scope(source({endorsementLabel:"Certificate details"})),null);
 assert.equal(scope(source({financialSchedule:"Cover particulars"})),null);
});
test("ambiguous duplicate current certificate headings fail closed",()=>{
 const ambiguous=source()+"\nCERTIFICATE OF INSURANCE\nMOTOR INSURANCE - GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE\n";
 assert.equal(scope(ambiguous),null);
});
test("ordinary GCV source without endorsement remains on existing parser",()=>{
 const ordinary="UNITED INDIA INSURANCE COMPANY LIMITED\nCERTIFICATE OF INSURANCE\n"+
  "MOTOR INSURANCE - GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE\n"+
  "Policy No. "+policy+"\n"+filler;
 assert.equal(scope(ordinary),null);
 assert.equal(scope(""),null);
 assert.equal(scope(null),null);
});
