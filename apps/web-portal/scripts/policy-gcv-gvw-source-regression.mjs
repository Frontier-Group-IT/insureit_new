import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  isGcvVehicleClass, gcvGvwGuardMode,
  assessVerifiedGcvGvw, draftMatchesCertifiedGcvSource,
} from "../lib/policy-gcv-gvw-source-evidence.mjs";

const GCV="Goods Carrying Vehicle";
const input=(value,evidence,overrides={})=>({
  vehicleClass:GCV, parserId:"united_india_gcv_native_pdf",
  checksPassed:18,warnings:[],
  fields:[{key:"vehicle_capacity",label:"Capacity",value,evidence,page:1}],
  ...overrides,
});
function certified(value,evidence,gvw,cc=null){
  const result=assessVerifiedGcvGvw(input(value,evidence));
  assert.equal(result.status,"certified",JSON.stringify(result));
  assert.equal(result.gvwKg,gvw);
  assert.equal(result.engineCc,cc);
  return result;
}
function requiresReview(value,evidence,overrides={}){
  const result=assessVerifiedGcvGvw(input(value,evidence,overrides));
  assert.equal(result.status,"review",JSON.stringify(result));
  return result;
}

// Tata Signa: 6,702 engine CC is NOT 35,000 kg GVW.
const signa=certified("6702",
  "Engine Capacity (CC): 6,702; Gross Vehicle Weight (KG): 35,000",35000,6702);
assert.equal(draftMatchesCertifiedGcvSource("6702","6702",signa),true);
assert.equal(draftMatchesCertifiedGcvSource("6701","6702",signa),false);
// An explicitly labeled, source-printed GVW scalar also works.
certified("35000","GVW (KG): 35000",35000);
certified("35000 KG","Gross Vehicle Weight: 35000 KG",35000);
// Certified CC / GVW schedule: NEVER choose first numeric token as GVW.
const paired=certified("6702/50000","CC/GVW: 6702/50000",50000,6702);
assert.equal(draftMatchesCertifiedGcvSource("6702","6702/50000",paired),true);
assert.equal(draftMatchesCertifiedGcvSource("50000","6702/50000",paired),false);

// False positives and source inconsistencies must remain review-only.
for(const [raw,evidence] of [
  ["6702","Native PDF policy schedule"],
  ["6702","GVW (KG): 35000"],
  ["6702","Vehicle Model Signa 3532, engine CC: 6702"],
  ["6702/50000","Engine Capacity 6702"],
  ["6702/50000","CC/GVW: 6702/35000"],
  ["35000","GVW 35000; Gross Vehicle Weight 40000"],
  ["1497","Tata Intra V30 model CC 1497"],
  ["702","ACE GOLD CC 702"],
  ["35000","GVW: 0"],
  ["999999","GVW: 999999"],
  ["35000","Engine Capacity (CC) 35000; GVW 35000"],
  ["50000/6702","CC/GVW: 6702/50000"],
  ["","GVW 35000"],
]){
  requiresReview(raw,evidence);
}
requiresReview("35000","GVW 35000",{warnings:["policy_source_review"]});
requiresReview("35000","GVW 35000",{checksPassed:0});
requiresReview("35000","GVW 35000",{checksPassed:17});
requiresReview("35000","GVW 35000",{checksPassed:19});
requiresReview("35000","GVW 35000",{parserId:""});
requiresReview("35000","GVW 35000",{fields:[]});
requiresReview("35000","GVW 35000",{fields:[
  {key:"vehicle_capacity",value:"35000",evidence:"GVW 35000"},
  {key:"vehicle_capacity",value:"6702",evidence:"CC 6702"},
]});
// All non-GCV classes bypass the sidecar, even under an enforce setting.
for(const cls of ["PCP","TWP","PCV","MISD","CPM","","Private Car",
 "Two Wheeler","Miscellaneous","Passenger Carrying Vehicle"]){
  assert.equal(isGcvVehicleClass(cls),false);
  assert.equal(assessVerifiedGcvGvw(input("6702","GVW 35000",{vehicleClass:cls})).status,"not_gcv");
}
assert.equal(isGcvVehicleClass("GCV"),true);
assert.equal(isGcvVehicleClass(GCV),true);

// Default OFF; full enforcement requires an explicit extra authorization.
const id="9a56bfbe-2211-4234-899f-cf1bea4a6d33";
assert.equal(gcvGvwGuardMode({}),"off");
assert.equal(gcvGvwGuardMode({mode:"enforce",intakeId:id}),"off");
assert.equal(gcvGvwGuardMode({mode:"shadow",intakeId:id}),"shadow");
assert.equal(gcvGvwGuardMode({mode:"enforce",intakeId:id,
  canaryIntakeIds:"00000000-0000-4000-8000-000000000001,"+id}),"enforce");
assert.equal(gcvGvwGuardMode({mode:"enforce",intakeId:id,
  canaryIntakeIds:"00000000-0000-4000-8000-000000000001"}),"off");
assert.equal(gcvGvwGuardMode({mode:"enforce",intakeId:id,enforceAll:true}),"enforce");
assert.equal(gcvGvwGuardMode({mode:"shadow",intakeId:id,enforceAll:true}),"shadow");

// Static integration smoke: canonical checks, financials, parser inputs and
// non-GCV payloads continue through their pre-existing routes.
const action=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",
  import.meta.url),"utf8");
for(const required of [
  'assessVerifiedGcvGvw, draftMatchesCertifiedGcvSource, gcvGvwGuardMode, isGcvVehicleClass',
  'mode:process.env.INSUREIT_GCV_GVW_MODE',
  'INSUREIT_GCV_GVW_CANARY_INTAKE_IDS',
  'INSUREIT_GCV_GVW_ENFORCE_ALL',
  'if(gcvGvwMode==="enforce"&&isGcvVehicleClass(pdfField("vehicle_class"))',
  'if(gcvGvwMode==="enforce"&&forwarded.draft.vehicleClass==="GCV")',
  'payload.vehicle.capacity=verifiedGvw;',
  'payload.vehicle.grossWeight=verifiedGvw;',
  'payload.vehicle.engineCapacity=String(gcvSourceEvidence.engineCc);',
  'await onboardPolicy(payload);',
  'verifiedCpaSelectionMatches(',
  'findPolicyOnboardingBusinessConflict',
  'payloadFromDraft(forwarded.draft,id,forwarded.draftRevision,',
  'draftMatchesCertifiedGcvSource(',
])assert.ok(action.includes(required),"Missing guarded integration: "+required);
const sidecar=readFileSync(new URL("../lib/policy-gcv-gvw-source-evidence.mjs",
  import.meta.url),"utf8");
for(const forbidden of [
  "fetch(", "from('policies')", 'from("policies")',
  "update(", "delete(", "createSupabaseAdminClient",
])assert.equal(sidecar.includes(forbidden),false,"Sidecar cannot write or access network");

console.log("GCV-only GVW verifier: source-certified, non-GCV parity, default-off and fail-closed tests PASSED");
