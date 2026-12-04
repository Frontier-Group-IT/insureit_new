import assert from 'node:assert/strict';
import {createNonproductionPgReplayLedger} from './postgres-inactive-replay-ledger.mjs';
const KEY='a'.repeat(64),DOC='11111111-1111-4111-8111-111111111111',SHA='b'.repeat(64);
const TOKEN='22222222-2222-4222-8222-222222222222';
function testDB(database_name='agent_b_uiic'){
 const calls=[],state=new Map();
 async function query(sql,params){
  calls.push({sql,params});
  if(sql.includes('current_database()'))return {rows:[{database_name,ledger_exists:true}]};
  if(sql.includes('claim_original_pdf_replay')){
   const [key]=params;if(state.has(key))return {rows:[{claimed:false,token:null}]};
   state.set(key,{token:TOKEN,status:'claimed'});
   return {rows:[{claimed:true,token:TOKEN}]};
  }
  if(sql.includes('complete_original_pdf_replay')){
   const [key,token,executionId]=params;const v=state.get(key);
   if(!v||v.status!=='claimed'||v.token!==token)return {rows:[{completed:false}]};
   state.set(key,{token,status:'completed',executionId});
   return {rows:[{completed:true}]};
  }
  throw Error('unknown SQL');
 }
 return {query,calls,state};
}
const db=testDB();
const ledger=await createNonproductionPgReplayLedger(db);
const p={key:KEY,intakeNumber:'PIR-261202-EF9191',documentId:DOC,pdfSha256:SHA,parserRevision:'native-v1'};
const [a,b]=await Promise.all([ledger.claim(p),ledger.claim(p)]);
assert.equal([a.claimed,b.claimed].filter(Boolean).length,1);
assert.equal(db.calls.filter(c=>c.sql.includes('claim_original_pdf_replay')).length,2);
assert.equal((await ledger.complete({key:KEY,token:TOKEN,executionId:'4159',documentId:DOC,pdfSha256:SHA,parserRevision:'native-v1'})).completed,true);
assert.equal((await ledger.complete({key:KEY,token:TOKEN,executionId:'4160',documentId:DOC,pdfSha256:SHA,parserRevision:'native-v1'})).completed,false);
assert.equal((await ledger.claim(p)).claimed,false);
assert.equal((await ledger.claim({...p,key:'c'.repeat(64),parserRevision:'native-v2'})).claimed,true);
await assert.rejects(()=>createNonproductionPgReplayLedger(testDB('postgres')),/NONPRODUCTION_DATABASE_NOT_VERIFIED/);
await assert.rejects(()=>createNonproductionPgReplayLedger(testDB('insureit_production')),/NONPRODUCTION_DATABASE_NOT_VERIFIED/);
await assert.rejects(()=>ledger.claim({...p,documentId:'not-uuid'}),/INVALID_ORIGINAL_REPLAY_IDENTITY/);
await assert.rejects(()=>ledger.complete({key:KEY,token:TOKEN,executionId:'0',documentId:DOC,pdfSha256:SHA,parserRevision:'native-v1'}),/INVALID_EXECUTION_EVIDENCE/);
assert.equal(db.calls.filter(x=>x.sql.includes('claim_original_pdf_replay')).every(x=>x.params.length===5),true);
console.log('PASS: parameterized durable PG replay claims and completion, duplicate and concurrency guard, production-name refusal');
