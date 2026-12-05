import test from 'node:test';
import assert from 'node:assert/strict';
import {REQUIRED,verifyCriticalPolicies} from './vapt-critical-policy-contract.mjs';

const valid=()=>REQUIRED.map(([table_name,policy_name,command,mode])=>({
 table_name,policy_name,command,mode,roles:'{authenticated}',rls_enabled:true
}));

test('verified metadata contract is not an authorization test',()=>{
 const x=verifyCriticalPolicies(valid());
 assert.equal(x.metadataContractPass,true);
 assert.equal(x.authorizationTested,false);
 assert.equal(x.policyPredicatesTested,false);
});
test('missing Firebase SELECT policy is a hard NO-GO',()=>{
 const x=verifyCriticalPolicies(valid().filter(x=>x.policy_name!=='firebase_customer_claim_documents_select'));
 assert.equal(x.metadataContractPass,false);
 assert.equal(x.missing.length,1);
});
test('missing RESTRICTIVE deletion guard is a hard NO-GO',()=>{
 const x=verifyCriticalPolicies(valid().filter(x=>!(x.table_name==='claim_documents'&&x.command==='DELETE')));
 assert.equal(x.metadataContractPass,false);
 assert.equal(x.missing.length,1);
});
test('replacing restrictive DELETE with permissive is a hard NO-GO',()=>{
 const rows=valid(), item=rows.find(x=>x.table_name==='claim_documents'&&x.command==='DELETE');item.mode='PERMISSIVE';
 const x=verifyCriticalPolicies(rows);
 assert.equal(x.metadataContractPass,false);
 assert.equal(x.invalid.length,1);
});
test('unverified role and disabled RLS fail closed',()=>{
 const rows=valid();rows[0].roles='{anon}';
 assert.equal(verifyCriticalPolicies(rows).invalid.length,1);
 const disabled=valid();for(const row of disabled)if(row.table_name==='claim_documents')row.rls_enabled=false;
 assert.equal(verifyCriticalPolicies(disabled).invalid.length,2);
});
test('duplicate or conflicting catalog metadata fails closed',()=>{
 const rows=valid();assert.throws(()=>verifyCriticalPolicies([...rows,rows[0]]),/Duplicate/);
 const broken=valid();broken[0].rls_enabled=false;
 assert.throws(()=>verifyCriticalPolicies(broken),/Conflicting/);
});
