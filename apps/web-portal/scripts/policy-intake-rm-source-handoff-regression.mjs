import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const get=(p)=>readFileSync(path.join(root,p),"utf8");
const resolver=get("lib/policy-intake-rm-source.ts");
const handoff=get("app/policy-intakes/handoff-actions.ts");
const actions=get("app/development/ai-policy-onboarding/actions.ts");

test("RM source resolves a single active intermediary and active Sales employee",()=>{
 assert.match(resolver,/eq\("account_status", "active"\)/);
 assert.match(resolver,/result\.data\.length !== 1/);
 assert.match(resolver,/loadPospMispAssociates\(admin\)/);
 assert.match(resolver,/if \(!employee\?\.full_name\?\.trim\(\)\)/);
 assert.match(resolver,/return \{ ok: true, rmName: employee\.full_name\.trim\(\) \}/);
});

test("diagnostics and PDF handoff use the identical canonical RM resolver",()=>{
 assert.match(actions,/import \{ resolveRmName \} from "@\/lib\/policy-intake-rm-source"/);
 assert.match(handoff,/import \{ resolveRmName \} from "@\/lib\/policy-intake-rm-source"/);
 assert.match(handoff,/const rmSource=verified\?await resolveRmName\(admin,intake\.lead_source_code\?\?"",intake\.lead_source_type\):null/);
 assert.match(handoff,/rmName:rmSource\?\.ok\?rmSource\.rmName:""/);
 assert.doesNotMatch(handoff,/issuanceDate:verified\?\(verifiedIssuanceDate\|\|approvedSigningDate\):"",rmName:""/);
});

test("verified fill-empty may repair only blank RM; reparse retains audited revision-CAS",()=>{
 assert.match(handoff,/"rmName","insuredName","vehicleClass"/);
 assert.match(handoff,/if\(!String\(original\[key\]\?\?""\)\.trim\(\)&&String\(draft\[key\]\?\?""\)\.trim\(\)\)/);
 assert.match(handoff,/\.eq\("intake_id",id\)\.eq\("revision",existingDraft\.revision\)/);
 assert.match(handoff,/revision:existingDraft\.revision\+1/);
 assert.doesNotMatch(resolver,/from\("policies"\)|onboardPolicy\(|from\("policy_intake_ai_auto_booking_attempts"\)/);
});
