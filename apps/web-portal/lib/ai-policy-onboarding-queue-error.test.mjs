import test from "node:test";
import assert from "node:assert/strict";
import {
  AiWorkerStageError, aiWorkerFailureKind, aiWorkerStage, aiWorkerDiagnosticCode,
} from "./ai-policy-onboarding-queue-error.mjs";

test("a nested n8n bridge 530 is classified without copying private payloads",()=>{
  const source=new Error("n8n_bridge_http_failure_530?token=SECRET&insured=PRIVATE");
  const classified=new AiWorkerStageError("n8n_extract",source);
  assert.equal(classified.kind,"http_530");
  assert.equal(aiWorkerDiagnosticCode(classified),"worker_n8n_extract_http_530");
  assert.equal(aiWorkerDiagnosticCode(classified).includes("SECRET"),false);
  assert.equal(aiWorkerDiagnosticCode(classified).includes("PRIVATE"),false);
});

test("the reason code stays stable across expected worker stages",()=>{
  const cases=[
    ["master_lookup","AI assessment master lookup failed","master_lookup"],
    ["duplicate_check","Canonical duplicate protection unavailable","duplicate_lookup"],
    ["verified_ocr_sync","Canonical verified OCR synchronization unavailable","verified_ocr_sync"],
    ["queue_finish","AI queue completion failed","queue_completion"],
    ["n8n_extract","AbortError: timed out","timeout"],
    ["n8n_extract","429 too many requests","rate_limited"],
    ["n8n_extract","n8n_nontata_http_530","http_530"],
  ];
  for(const [stage,message,kind] of cases){
    const e=new AiWorkerStageError(stage,new Error(message));
    assert.equal(e.kind,kind);
    assert.equal(aiWorkerDiagnosticCode(e),`worker_${stage}_${kind}`);
  }
});

test("unknown stage and raw exception never pass into persistence",()=>{
  const e=new AiWorkerStageError("secret.customer.123",new Error("Policy holder identity and signed PDF URL"));
  assert.equal(e.stage,"other");
  assert.equal(e.kind,"unexpected");
  assert.equal(aiWorkerDiagnosticCode(e),"worker_other_unexpected");
  assert.equal(aiWorkerStage("__proto__"),"other");
  assert.equal(aiWorkerFailureKind(null),"unexpected");
});
