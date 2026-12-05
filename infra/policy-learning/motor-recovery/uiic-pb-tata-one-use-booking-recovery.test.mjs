import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205004500_uiic_pb_tata_one_use_booking_recovery.sql',import.meta.url),'utf8');
const worker=readFileSync(new URL('../../../apps/web-portal/lib/ai-policy-auto-booking-server.ts',import.meta.url),'utf8');
test('exact original policy and document only; immutable review is not reset',()=>{
 for(const token of [
  '73eaf092-888f-4004-b964-5a3dacbc036d','PIR-261205-0D9A8D',
  'ec7217ee-6e2a-4581-a792-8f969ee17509',
  '2009003126P113722520',
  'f73ad041f7c5ff1c66b6763e55bcc4f068389156a7c61dd6df90bc3bd4f291a4',
  'policy_intake_ai_uiic_pb_tata_signa_replay_audit',
  'original.failure_code=\'source_pdf_review\'',
  'q.exception_codes=ARRAY[\'booking_review_required\']::text[]',
  'q.last_error_code=\'uiic_insurer_product_vehicle_conflict\'',
  'q.checks_passed=18','q.parser_id=\'united_india_gcv_punjab_split_gst_native_pdf\'',
  'q.lease_id IS NULL','q.leased_until IS NULL',
  'source.published_n8n_version=\'96346353-4f1e-4c20-aa69-9dc116dbf976\'',
  'source.required_web_commit=\'9408f54079cce840504c733d708430b9be2f4bc2\'',
  'policy_intake_ai_duplicate_match_evidence',
  'policy_intake_onboarding_drafts',
  'policy_documents pd WHERE pd.source_intake_id',
  'FOR UPDATE OF q SKIP LOCKED',
  'ON CONFLICT DO NOTHING',
  'intake_id uuid PRIMARY KEY',
  'ENABLE ROW LEVEL SECURITY',
  'REVOKE ALL',
 ])assert.ok(sql.includes(token),token);
 assert.doesNotMatch(sql,/UPDATE\s+public\.policy_intake_ai_auto_booking_attempts/i);
 assert.doesNotMatch(sql,/UPDATE\s+public\.policy_intake_ai_processing_queue/i);
 assert.doesNotMatch(sql,/DELETE\s+FROM\s+public\./i);
});
test('old-gate draft is machine-generated, exactly source-pinned, and never operator-edited',()=>{
 for(const expected of [
  "i.status='in_review' AND i.ocr_status='completed'",
  "dft.revision=1","dft.created_at=dft.updated_at",
  "dft.updated_by_profile_id=original.operator_profile_id",
  "dft.created_at>original.finished_at",
  "dft.draft_payload->>'policyNo'='2009003126P113722520'",
  "dft.draft_payload->>'registrationNo'='PB02FG7723'",
  "dft.draft_payload->>'make'='Tata'",
  "dft.draft_payload->>'model'='SIGNA 2832.TK BSVI HD 16BOX'",
  "dft.draft_payload->>'od'='18695'",
  "dft.draft_payload->>'tp'='44375'",
  "dft.draft_payload->>'cpa'='0'",
  "dft.draft_payload->>'cpaOpted'='No'",
 ])assert.ok(sql.includes(expected),expected);
 assert.doesNotMatch(sql,/UPDATE\\s+public\\.policy_intake_onboarding_drafts/i);
});
test('claim and finish are service-role-only, and finalizer pins active function',()=>{
 for(const token of [
  'claim_ai_auto_booking_uiic_pb_tata_v1',
  'finish_ai_auto_booking_uiic_pb_tata_v1',
  'current_user<>\'service_role\'',
  'fcbf3becd1c749e50194cd8b46cd032d',
  'uiic_pb_tata_finalizer_function_drift',
  'policy_register_unverified',
 ])assert.ok(sql.includes(token),token);
 assert.ok(!sql.includes('SECURITY DEFINER'));
 assert.ok(sql.includes('RETURNING recovery.intake_id,recovery.document_id,recovery.extraction_fingerprint'));
});
test('ordinary auto-booking worker runs one separate source-gated claim last',()=>{
 for(const token of [
  'uiicPbTataRecovery?:boolean',
  'claim.uiicPbTataRecovery?"finish_ai_auto_booking_uiic_pb_tata_v1"',
  'admin.rpc("claim_ai_auto_booking_uiic_pb_tata_v1"',
  'p_operator_profile_id:operatorId,p_limit:1',
  'uiicPbTataRecovery:true',
  'await processClaim(claim)',
 ])assert.ok(worker.includes(token),token);
 assert.ok(worker.indexOf('claim_ai_auto_booking_uiic_pb_tata_v1')>
   worker.indexOf('claim_ai_auto_booking_uiic_uk14_lpk_v1'));
});
