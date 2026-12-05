import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261205004600_uiic_pb_tata_source_gst_reconciliation.sql",import.meta.url),"utf8");

test("Original Punjab Tata source CGST/SGST components reconcile with printed invoice",()=>{
 const od=18695,tp=44375,cpa=325,net=63070;
 const gstComponents=[1721,1721,1099,1099],printedTax=gstComponents.reduce((a,b)=>a+b,0);
 assert.equal(od+tp,net);
 assert.equal(printedTax,5640);
 assert.equal(net+printedTax,68710);
 assert.equal(tp-cpa,44050);
 const generic=(od+cpa)*.18 + (tp-cpa)*.05;
 assert.equal(generic,5626.1);
 assert.equal(Math.round((printedTax-generic)*100),1390);
});

test("Source correction acts only on independently verified current UIIC Punjab Tata PDF",()=>{
 for(const guard of [
   "united_india_gcv_punjab_split_gst_native_pdf",
   "i.processing_lane='automation'",
   "i.status='in_review'",
   "i.ocr_status='completed'",
   "q.checks_passed=18",
   "q.extraction_fingerprint ~ '^[a-f0-9]{64}$'",
   "d.is_current=true",
   "d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path",
   "i.ocr_fields @> jsonb_build_array",
   "'vehicle_make','value','Tata Motors'",
   "'vehicle_model','value','SIGNA 2832.TK BSVI HD 16BOX'",
   "'vehicle_registration_number','value',v_policy.registration_number",
   "'policy_number','value',v_policy.policy_no_normalized",
   "v_source_count<>1",
   "uiic_pb_tata_certified_invoice_unreconciled",
 ])assert.ok(sql.includes(guard),guard);
 assert.ok(sql.includes("BEFORE INSERT ON public.policy_premium_details"));
 assert.ok(sql.includes("IF v_source_count=0 THEN RETURN NEW"));
 assert.doesNotMatch(sql,/UPDATE public\.policy_intake_ai_processing_queue/i);
 assert.doesNotMatch(sql,/INSERT INTO public\.policies\b/i);
});

test("future invoices use printed net/GST/gross only if source and booked canonical premium reconcile",()=>{
 for(const guard of [
   "v_od<>NEW.od_premium",
   "v_tp<>NEW.tp_premium+NEW.cpa_amount",
   "v_net<>NEW.net_premium",
   "v_gross<>v_net+v_gst",
   "NEW.cpa_opted IS DISTINCT FROM (NEW.cpa_amount>0)",
   "NEW.calculation_overridden:=true",
   "NEW.override_reason:=",
 ])assert.ok(sql.includes(guard),guard);
 assert.ok(sql.includes("RETURN NEW;"));
});

test("existing issued policy is corrected once with immutable exact-source audit",()=>{
 for(const guard of [
  "73eaf092-888f-4004-b964-5a3dacbc036d",
  "d83244ff-9cd0-4c7e-96ec-1a4d33e5c978",
  "2009003126P113722520",
  "f73ad041f7c5ff1c66b6763e55bcc4f068389156a7c61dd6df90bc3bd4f291a4",
  "rec.state='booked'",
  "original.state='review_required'",
  "pd.od_premium=18695 AND pd.tp_premium=44050",
  "pd.cpa_opted=true AND pd.cpa_amount=325",
  "pd.net_premium=63070 AND pd.gst_amount=5626.10",
  "pd.gross_premium=68696.10",
  "gst_amount=5640,gross_premium=68710",
  "uiic_pb_tata_exact_source_gst_compare_and_swap_failed",
  "FOR UPDATE OF pd",
  "policy_id uuid PRIMARY KEY",
  "ENABLE ROW LEVEL SECURITY",
  "REVOKE ALL",
 ])assert.ok(sql.includes(guard),guard);
 assert.equal((sql.match(/UPDATE public\.policy_premium_details/g)||[]).length,1);
 assert.doesNotMatch(sql,/DELETE\s+FROM public\./i);
 assert.doesNotMatch(sql,/UPDATE public\.policies\b/i);
});
