#!/usr/bin/env node
/**
 * Read-only critical RLS policy metadata verifier.
 * Checks names, roles, mode and command only; does not prove policy predicates
 * authorize the intended users or prevent cross-customer document access.
 */
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const REQUIRED=Object.freeze([
  ['claim_documents','firebase_customer_claim_documents_select','SELECT','PERMISSIVE'],
  ['claim_documents','staff_delete_reserved_for_it_super_user','DELETE','RESTRICTIVE'],
  ['policy_documents','firebase_customer_policy_documents_select','SELECT','PERMISSIVE'],
  ['policy_documents','staff_delete_reserved_for_it_super_user','DELETE','RESTRICTIVE'],
  ['claims','firebase_customer_claims_select','SELECT','PERMISSIVE'],
  ['claim_document_verifications','staff_delete_reserved_for_it_super_user','DELETE','RESTRICTIVE'],
]);

export function verifyCriticalPolicies(rows) {
  if(!Array.isArray(rows)) throw new Error('Expected catalog rows');
  const ids=new Set();
  const tables=new Map();
  for(const r of rows) {
    if(!r || typeof r.table_name!=='string' || typeof r.rls_enabled!=='boolean') throw new Error('Invalid metadata row');
    const id=r.table_name+'|'+(r.policy_name??'');
    if(ids.has(id)) throw new Error('Duplicate policy identity'); ids.add(id);
    if(tables.has(r.table_name)&&tables.get(r.table_name)!==r.rls_enabled) throw new Error('Conflicting RLS flags');
    tables.set(r.table_name,r.rls_enabled);
  }
  const missing=[],invalid=[];
  for(const [table,name,command,mode] of REQUIRED) {
    const r=rows.find(row=>row.table_name===table&&row.policy_name===name);
    if(!r) {missing.push(table+' / '+name);continue;}
    if(!r.rls_enabled||r.command!==command||r.mode!==mode||r.roles!=='{authenticated}')
      invalid.push(table+' / '+name);
  }
  return {checked:REQUIRED.length,missing,invalid,metadataContractPass:missing.length===0&&invalid.length===0,
    authorizationTested:false,policyPredicatesTested:false};
}

async function main(args) {
  if(args.length!==1) throw new Error('Usage: node vapt-critical-policy-contract.mjs PRIVATE_CATALOG_JSON');
  const rows=JSON.parse(await readFile(resolve(args[0]),'utf8'));
  const result=verifyCriticalPolicies(rows);
  console.log(JSON.stringify(result,null,2));
  if(!result.metadataContractPass) {
    console.error('STAGING AUTHORIZATION PARITY NO-GO: critical policy metadata missing or altered.');
    process.exitCode=2;
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{console.error('STAGING AUTHORIZATION PARITY NO-GO:',e.message);process.exitCode=2;});
