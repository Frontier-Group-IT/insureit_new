import assert from "node:assert/strict";
import {test} from "node:test";
import {approvedAgentALocalStageOrigins} from "../lib/agent-a-local-stage-environment.ts";
const base=()=>({
 NODE_ENV:"development",
 AGENT_A_LOCAL_E2E_MODE:"1",
 AGENT_A_ISOLATED_LOCAL_DB_CONFIRMATION:"I_CONFIRM_ISOLATED_LOCAL_DATABASE",
 NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:54321",
 INSUREIT_N8N_OCR_WEBHOOK_URL:"http://127.0.0.1:5678/webhook/insureit-policy-intake-icici-v1",
 INSUREIT_N8N_OCR_HEADER_SECRET:"synthetic-local-secret-012345678901234567",
});
test("allows only explicitly signed development local web-to-n8n source staging",()=>{
 assert.deepEqual(approvedAgentALocalStageOrigins(base()),{
  supabaseOrigin:"http://127.0.0.1:54321",n8nOrigin:"http://127.0.0.1:5678"});
});
test("never overrides production/preview live n8n and Supabase origins",()=>{
 for(const e of [
  {...base(),NODE_ENV:"production"},
  {...base(),VERCEL:"1"},
  {...base(),VERCEL_ENV:"preview"},
  {...base(),AGENT_A_LOCAL_E2E_MODE:""},
  {...base(),AGENT_A_ISOLATED_LOCAL_DB_CONFIRMATION:""},
  {...base(),NEXT_PUBLIC_SUPABASE_URL:"https://ilzhsfqqjyppzzvfscmh.supabase.co"},
  {...base(),INSUREIT_N8N_OCR_WEBHOOK_URL:"https://n8n.nishant.uk/webhook/insureit-policy-intake-icici-v1"},
  {...base(),INSUREIT_N8N_OCR_WEBHOOK_URL:"http://127.0.0.1:5678/webhook/unrelated-book"},
  {...base(),INSUREIT_N8N_OCR_HEADER_SECRET:"bad"},
  {...base(),NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:5678"},
 ])assert.equal(approvedAgentALocalStageOrigins(e),null);
});
