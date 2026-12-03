import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {test} from "node:test";
const f=readFileSync(new URL("../../../infra/policy-learning/candidates/agent-a-iffco-tata-unified-motor-finalizer.sql",import.meta.url),"utf8");
const start=f.indexOf("CREATE OR REPLACE FUNCTION public.finalize_policy_intake_motor_v1(");
assert.ok(start>0,"exact production function must exist");
const original=f.slice(start).replace(/\$function\$;\s*$/,"$function$\n");
test("both exact scoped authorizations and immutable original histories exist",()=>{
 assert.equal((original.match(/-- Agent A: ONLY exact 797E39/g)||[]).length,1);
 assert.equal((original.match(/-- Agent A exact stale-BH 8D0360/g)||[]).length,1);
 assert.equal((original.match(/policy_intake_ai_iffco_797e39_recovery/g)||[]).length>=2,true);
 assert.equal((original.match(/policy_intake_ai_tata_8d0360_bh_recovery/g)||[]).length>=2,true);
 for(const part of ["prior.failure_code='extraction_review'","original.failure_code='canonical_booking_review'","original.failure_code='commercial_identity_review'","repair.repaired_revision=recovery.draft_revision","recovery.draft_revision=p_expected_revision","doc.is_current=true"])assert.ok(original.includes(part),part);
});
test("remove only two additions and recreate authoritative production function byte for byte",()=>{
 let normalized=original;
 const guardStart="   ) and not exists (\n    -- Agent A: ONLY exact 797E39";
 const guardEnd="   )) then\n    raise exception 'Policy Intake requires an explicitly assigned reviewer or an active verified automation claim.';";
 const x=normalized.indexOf(guardStart);
 const y=normalized.indexOf(guardEnd,x);
 assert.ok(x>=0&&y>x);
 assert.ok(normalized.slice(x,y).includes("-- Agent A exact stale-BH 8D0360"));
 normalized=normalized.slice(0,x)+guardEnd+normalized.slice(y+guardEnd.length);
 const tailStart=" if v_intake.intake_number='PIR-261202-797E39' then";
 const tailEnd=" delete from public.policy_intake_onboarding_drafts where intake_id=p_intake_id;";
 const a=normalized.indexOf(tailStart),b=normalized.indexOf(tailEnd,a);
 assert.ok(a>=0&&b>a);
 assert.ok(normalized.slice(a,b).includes("if v_intake.intake_number='PIR-261201-8D0360'"));
 normalized=normalized.slice(0,a)+normalized.slice(b);
 normalized=normalized.replace("\n v_agent_a_changed integer;","");
 const digest=createHash("md5").update(normalized).digest("hex");
 assert.equal(digest,"05d051d73139656aa6be52552fda3398",
  "Unmodified production Motor finalizer must round-trip exactly after removing ONLY two new recovery paths");
});
