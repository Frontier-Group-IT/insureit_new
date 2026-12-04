/**
 * Agent B NONPRODUCTION ONLY Postgres-backed atomic n8n replay coordinator.
 * Requires the disposable SQL schema from
 * infra/policy-learning/tests/agent-b-inactive-original-replay-durable-ledger.sql.
 * Pass a server-side pg Pool/Client with parameterized query(sql, params).
 * No production Supabase use: hard fail unless DB is allowlisted agent_b_*.
 * Never releases uncertain claims. An operator must inspect real execution.
 */
const HEX=/^[0-9a-f]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ID=/^PIR-\d{6}-[A-F0-9]{6}$/;
const err=reason=>{throw new Error('AGENT_B_NONPROD_LEDGER_'+reason)};
export async function createNonproductionPgReplayLedger({query}){
 if(typeof query!=='function')err('PARAMETERIZED_PG_QUERY_REQUIRED');
 const check=await query("select current_database() as database_name, to_regclass('agent_b_inactive.original_pdf_replays') is not null as ledger_exists",[]);
 const row=check?.rows?.[0];
 if(!row||!/^agent_b_(?:uiic|intake_[a-z0-9_]+)$/.test(String(row.database_name||''))||row.ledger_exists!==true)
   err('NONPRODUCTION_DATABASE_NOT_VERIFIED');
 return Object.freeze({
  async claim({key,intakeNumber,documentId,pdfSha256,parserRevision}){
   if(!HEX.test(key||'')||!ID.test(intakeNumber||'')||
     !UUID.test(documentId||'')||!HEX.test(pdfSha256||'')||
     typeof parserRevision!=='string'||!parserRevision.trim()||parserRevision.length>200)
     err('INVALID_ORIGINAL_REPLAY_IDENTITY');
   const result=await query(
    'select claimed,token from agent_b_inactive.claim_original_pdf_replay($1,$2,$3::uuid,$4,$5)',
    [key,intakeNumber,documentId,pdfSha256,parserRevision]);
   const row=result?.rows?.[0];
   if(typeof row?.claimed!=='boolean')err('ATOMIC_CLAIM_RESULT_UNAVAILABLE');
   return {claimed:row.claimed,token:row.claimed?row.token:null};
  },
  async complete({key,token,executionId,documentId,pdfSha256,parserRevision}){
   if(!HEX.test(key||'')||!UUID.test(token||'')||
     !/^[1-9]\d{0,15}$/.test(String(executionId||''))||
     !UUID.test(documentId||'')||!HEX.test(pdfSha256||'')||
     typeof parserRevision!=='string'||!parserRevision.trim())
     err('INVALID_EXECUTION_EVIDENCE');
   const r=await query(
    'select agent_b_inactive.complete_original_pdf_replay($1,$2::uuid,$3::bigint,$4::uuid,$5,$6) as completed',
    [key,token,String(executionId),documentId,pdfSha256,parserRevision]);
   if(typeof r?.rows?.[0]?.completed!=='boolean')err('EXECUTION_COMPLETION_RESULT_UNAVAILABLE');
   return {completed:r.rows[0].completed};
  }
 });
}
