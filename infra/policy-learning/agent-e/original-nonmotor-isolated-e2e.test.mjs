import test from 'node:test';
import assert from 'node:assert/strict';
import {preflight} from './original-nonmotor-isolated-e2e.mjs';
const keys=['INSUREIT_AGENT_E_ISOLATED_APP_ORIGIN','INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF',
 'NEXT_PUBLIC_SUPABASE_URL','INSUREIT_AGENT_D_NONMOTOR_CANDIDATE','INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN'];
const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
const clear=()=>{for(const key of keys)delete process.env[key];};
const restore=()=>{clear();for(const [k,v] of Object.entries(old))if(v!==undefined)process.env[k]=v;};
test('Real private-source application cannot run without isolated runtime; no fake pass',()=>{
 clear();
 assert.throws(()=>preflight('PIR-261202-41FF80'),/isolated_application_origin_missing/);
 restore();
});
test('No production, preview, unrelated hostname, or wrong DB ref can execute',()=>{
 clear();
 try{
  process.env.INSUREIT_AGENT_E_ISOLATED_APP_ORIGIN='https://portal.insureit.in/';
  assert.throws(()=>preflight('PIR-261202-41FF80'),/nonloopback_application_forbidden/);
  process.env.INSUREIT_AGENT_E_ISOLATED_APP_ORIGIN='http://127.0.0.1:3000/';
  process.env.INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF='ilzhsfqqjyppzzvfscmh';
  assert.throws(()=>preflight('PIR-261202-41FF80'),/known_live_database_forbidden/);
  process.env.INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF='ubkwtjyvbdvepzbxoikq';
  assert.throws(()=>preflight('PIR-261202-41FF80'),/known_live_database_forbidden/);
  process.env.INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF='abcdefghijklmnopqrst';
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://ilzhsfqqjyppzzvfscmh.supabase.co';
  assert.throws(()=>preflight('PIR-261202-9A7F7D'),/isolated_application_database_mismatch/);
  process.env.NEXT_PUBLIC_SUPABASE_URL='https://abcdefghijklmnopqrst.supabase.co';
  assert.throws(()=>preflight('PIR-261202-9A7F7D'),/nonproduction_candidate_disabled/);
 }finally{restore();}
});
test('Marine and all other intakes are excluded from Non-Motor isolated booking',()=>{
 assert.throws(()=>preflight('PIR-261202-26A988'),/intake_not_allowlisted/);
 assert.throws(()=>preflight('PIR-261202-EF9191'),/intake_not_allowlisted/);
});
