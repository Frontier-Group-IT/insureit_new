import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";
import {mockMagmaPrivateCar} from "../../infra/n8n-local/tests/fixtures/magma-private-car-synthetic-fixture.mjs";
import {analyzeNativeParserLearningResult as analyze} from "./policy-learning-native-result.mjs";

const here=path.dirname(fileURLToPath(import.meta.url));
const code=fs.readFileSync(path.resolve(here,"../../infra/n8n-local/extensions/magma-private-car-package-source-candidate.js"),"utf8");
const module={exports:{}};
vm.runInNewContext(code,{module,exports:module.exports});
const parse=module.exports.parseMagmaPrivateCar;
const text=mockMagmaPrivateCar();
const base=parse(text);
const good=analyze(base);
assert.equal(good.state,"source_parser_checks_passed");
assert.equal(good.checkCount,18);
assert.equal(good.failedCount,0);
assert.equal(good.bookingAllowed,false);

const delhi=parse(text.replace("Vehicle Registration No. HR30Z0885","Vehicle Registration No. DL9CBG1234"));
assert.equal(analyze(delhi).state,"source_parser_checks_passed");

const badReg=parse(text.replace("Vehicle Registration No. HR30Z0885","Vehicle Registration No. MP9CBG1234"));
const regLearning=analyze(badReg);
assert.deepEqual(regLearning.failedChecks,["vehicle_registration_verified"]);
assert.equal(regLearning.trainingCandidates[0].kind,"registration_syntax_or_source");
assert.equal(regLearning.trainingCandidates[0].verified,false);

const badFuel=parse(text.replace("RENAULT / TRIBER RXE MT","RENAULT / UNKNOWN ELECTRIC MODEL"));
const fuelLearning=analyze(badFuel);
assert.equal(fuelLearning.trainingCandidates.some(item=>item.kind==="manufacturer_model_fuel_evidence"),true);
assert.equal(fuelLearning.bookingAllowed,false);
assert.equal(fuelLearning.autoPromote,false);

const missingIssue=parse(text.replace("Date of Issue : 20/11/2026","No printed issuance date"));
assert.equal(analyze(missingIssue).remainingFailures>=1,true);

const poisoned={...badReg,fields:[...badReg.fields,{
  key:"policy_number",value:"TOP SECRET POLICY 111",evidence:"TOP SECRET HOLDER"
}],warnings:["TOP SECRET CUSTOMER"],error_code:"TOP SECRET VIN"};
const report=JSON.stringify(analyze(poisoned));
for(const secret of ["TOP SECRET","MR SAMPLE CUSTOMER","P0123456789","CHASSIS123456789"])
  assert.equal(report.includes(secret),false,secret);
const substituted={...base.checks};
delete substituted.vehicle_registration_verified;
substituted.customer_identity_1234567890=false;
assert.equal(analyze({...base,checks:substituted}).reason,"invalid_parser_check_contract");
assert.equal(analyze({...base,checks:{...base.checks,extra_undocumented_check:true}}).reason,"invalid_parser_check_contract");
assert.equal(analyze({...base,parser_id:"unknown_parser"}).reason,"unsupported_or_untrusted_parser_contract");
assert.equal(analyze({...base,checks:{...base.checks,vehicle_registration_verified:"true"}}).reason,"invalid_parser_check_contract");
console.log("Magma native parser-result learning bridge: PASS");
