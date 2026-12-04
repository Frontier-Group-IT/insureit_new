import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const sql=readFileSync(new URL("../../../supabase/migrations/20261204150000_ai_ocr_duplicate_trigger_linear_scan.sql",import.meta.url),"utf8");
test("optimized duplicate reconciliation keeps the exact original identity, advisory lock and review scope",()=>{
  for(const gate of [
    "CREATE OR REPLACE FUNCTION public.ai_intake_reconcile_parsed_duplicate_v1()",
    "RETURNS trigger","SECURITY DEFINER",
    "if tg_table_name='policy_intake_requests'",
    "public.ai_intake_normalized_policy_no_v1(new.ocr_fields,d.draft_payload)",
    "public.ai_intake_normalized_policy_no_v1(i.ocr_fields,new.draft_payload)",
    "if coalesce(v_number,'')='' then return new",
    "pg_advisory_xact_lock(hashtextextended('ai-policy-duplicate:'||v_number,0))",
    "first_match as materialized",
    "registered_policy as materialized",
    "verified_candidates as materialized",
    "public.ai_intake_normalized_policy_no_v1(prior.ocr_fields,prior_d.draft_payload)=v_number",
    "public.ai_intake_normalized_policy_no_v1(i.ocr_fields,d.draft_payload)=v_number",
    "order by prior.created_at,prior.id",
    "where q.state='verified'",
    "i.status in ('processing','ready_for_review','in_review','needs_attention')",
    "policy_no_normalized=v_number",
    "and (earliest.created_at,earliest.id)<(candidate.created_at,candidate.id)",
    "exception_codes=array['duplicate_policy']::text[]",
    "last_error_code=null,retry_after=now(),processed_at=now(),updated_at=now()",
    "q.intake_id=candidate.id and q.state='verified'",
    "return new;",
  ])assert.ok(sql.includes(gate),"Lost original duplicate guard "+gate);
  assert.doesNotMatch(sql,/\bdelete\s+from\b|\btruncate\b|disable\s+trigger|drop\s+trigger|alter\s+table\s+.*disable/i);
  assert.doesNotMatch(sql,/insert\s+into\s+public\.policies|set\s+status='completed'|final_policy_id\s*=/i);
  assert.ok(!sql.includes("where q.intake_id=i.id and q.state='verified'\n   and i.status"),
    "Original correlated full-queue update must not reappear");
});

const comparable=(a,b)=>a.created<b.created||(a.created===b.created&&a.id<b.id);
const eligible=new Set(["processing","ready_for_review","in_review","needs_attention"]);
const original=(items,registered)=>{
  const result=[];
  for(const i of items){
    if(i.queue!=="verified"||!eligible.has(i.status)||!i.number)continue;
    const earlier=items.some(p=>p.number===i.number&&comparable(p,i));
    if(registered.has(i.number)||earlier)result.push(i.id);
  }
  return result.sort();
};
const faster=(items,registered)=>{
  const earliest=new Map();
  for(const i of items){
    if(!i.number)continue;
    const prev=earliest.get(i.number);
    if(!prev||comparable(i,prev))earliest.set(i.number,i);
  }
  return items.filter(i=>i.queue==="verified"&&eligible.has(i.status)&&i.number
    &&(registered.has(i.number)||(earliest.has(i.number)&&comparable(earliest.get(i.number),i))))
    .map(i=>i.id).sort();
};
test("earliest match and original per-row historical duplicate search are equivalent",()=>{
  const items=[
    {id:"a",created:1,number:"P111",status:"completed",queue:"verified"},
    {id:"b",created:2,number:"P111",status:"processing",queue:"verified"},
    {id:"c",created:2,number:"P111",status:"in_review",queue:"verified"},
    {id:"d",created:2,number:"P222",status:"processing",queue:"verified"},
    {id:"e",created:2,number:"P222",status:"ready_for_review",queue:"exception"},
    {id:"f",created:3,number:"P333",status:"in_review",queue:"verified"},
    {id:"g",created:4,number:"P333",status:"processing",queue:"verified"},
    {id:"h",created:0,number:"P444",status:"rejected",queue:"duplicate"},
    {id:"i",created:5,number:"P444",status:"needs_attention",queue:"verified"},
    {id:"j",created:3,number:"",status:"processing",queue:"verified"},
    {id:"k",created:1,number:"P555",status:"ready_for_review",queue:"verified"},
  ];
  for(const registered of [new Set(),new Set(["P222"]),new Set(["P555"]),new Set(["P111","P222","P333"])]){
    assert.deepEqual(faster(items,registered),original(items,registered));
  }
  assert.deepEqual(faster(items,new Set()),["b","c","g","i"]);
  assert.deepEqual(faster(items,new Set(["P222","P555"])),["b","c","d","g","i","k"]);
});
test("ordering ties by intake ID and leaves earliest verified source untouched absent existing policy",()=>{
 const data=[{id:"b",created:100,number:"X",status:"processing",queue:"verified"},
             {id:"a",created:100,number:"X",status:"processing",queue:"verified"},
             {id:"c",created:100,number:"Y",status:"ready_for_review",queue:"verified"}];
 assert.deepEqual(faster(data,new Set()),["b"]);
 assert.deepEqual(faster(data,new Set(["Y"])),["b","c"]);
});
