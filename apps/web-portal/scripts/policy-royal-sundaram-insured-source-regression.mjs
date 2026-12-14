import assert from "node:assert/strict";
import test from "node:test";
import {selectVerifiedN8nInsuredDraftIdentity} from "../lib/policy-n8n-onboarding-insured.ts";

const parser="royal_sundaram_private_car_package_native_pdf";
const current=[{key:"insured_name",value:"Mrs PRIYANKA KAUSHIK",page:null,evidence:"Royal Sundaram original PDF: Insured Name"}];
const linked={id:"4dc40eb0-9525-491e-8fc9-bcc1e0e08492",name:"SUBHASH BABU"};

test("Royal Sundaram 19-check PDF identity replaces unrelated linked-master draft name",()=>{
 const result=selectVerifiedN8nInsuredDraftIdentity(current,linked,parser);
 assert.deepEqual(result,{name:"Mrs PRIYANKA KAUSHIK",matchedCustomerId:null,needsManualReview:true,source:"conflict"});
});

test("Royal Sundaram verified PDF identity is kept without a linked master",()=>{
 const result=selectVerifiedN8nInsuredDraftIdentity(current,null,parser);
 assert.equal(result.name,"Mrs PRIYANKA KAUSHIK");
 assert.equal(result.source,"verified_pdf");
 assert.equal(result.matchedCustomerId,null);
});

test("Wrong PDF evidence is rejected; no unverifiable master name fallback",()=>{
 const result=selectVerifiedN8nInsuredDraftIdentity([{...current[0],evidence:"unverified"}],linked,parser);
 assert.equal(result.source,"missing");
 assert.equal(result.name,"");
 assert.equal(result.matchedCustomerId,null);
});
test("Correct original-PDF insured matches the same linked customer without conflict",()=>{
 const match={...linked,name:"Mrs PRIYANKA KAUSHIK"};
 const result=selectVerifiedN8nInsuredDraftIdentity(current,match,parser);
 assert.equal(result.source,"linked_master");
 assert.equal(result.matchedCustomerId,match.id);
});
