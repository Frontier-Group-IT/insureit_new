/**
 * Agent E private original-PDF integration runner. NO defaults, no live DB.
 * It rejects unavailable evidence BEFORE the single isolated backend POST,
 * then independently confirms persisted canonical records with read-only psql.
 * No PDF, credentials, policy/customer identity or signed SHA logged.
 */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const SHA=/^[a-f0-9]{64}$/i;
const cases=new Map([
 ['PIR-261202-41FF80',{issuance:'2026-11-25',product:'Engineering',net:'14830',igst:'2669.40',round:0,gross:'17499.40',sum:'6850000'}],
 ['PIR-261202-9A7F7D',{issuance:'2026-11-20',product:'Fire & Property',net:'816.49',igst:'146.97',round:-46,gross:'963.00',sum:'784700'}]
]);
const get=k=>process.env[k]?.trim()||'';
const deny=k=>{throw Error(k)};
const check=(v,re,k)=>re.test(v)?v:deny(k);
export function preflight(intake){
 if(!cases.has(intake))deny('intake_not_allowlisted');
 const origin=get('INSUREIT_AGENT_E_ISOLATED_APP_ORIGIN');
 if(!origin)deny('isolated_application_origin_missing');
 let url;try{url=new URL(origin)}catch{deny('isolated_application_origin_invalid')}
 if(url.protocol!=='http:'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.username||url.password||url.search||url.hash||url.pathname!=='/')deny('nonloopback_application_forbidden');
 const local=get('INSUREIT_AGENT_D_ISOLATED_RUNTIME')==='local-cli';
 let ref='';
 if(local){
   if(get('VERCEL_ENV')||get('NEXT_PUBLIC_SUPABASE_URL')!=='http://127.0.0.1:54321'||
      url.origin!=='http://127.0.0.1:3000'||
      get('INSUREIT_AGENT_D_LOCAL_RUNTIME_APPROVED')!=='isolated-loopback-only')
      deny('agent_d_local_loopback_origin_not_attested');
   check(get('INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE'),
     /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i,
     'local_docker_instance_nonce_missing');
 }else{
   ref=check(get('INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF'),
     /^[a-z0-9]{20}$/,'isolated_database_ref_missing');
   if(['ilzhsfqqjyppzzvfscmh','ubkwtjyvbdvepzbxoikq'].includes(ref))
     deny('known_live_database_forbidden');
   if(get('NEXT_PUBLIC_SUPABASE_URL')!==`https://${ref}.supabase.co`)
     deny('isolated_application_database_mismatch');
 }
 if(get('INSUREIT_AGENT_D_NONMOTOR_CANDIDATE')!=='enabled-in-isolated-test')deny('nonproduction_candidate_disabled');
 if(get('INSUREIT_AI_AUTO_BOOKING_ENABLED')!=='true')deny('isolated_auto_booking_context_disabled');
 if(!get('INSUREIT_AI_AUTO_BOOKING_OPERATOR_EMAIL')||get('INSUREIT_AI_AUTO_BOOKING_OPERATOR_PASSWORD').length<16)deny('isolated_real_operator_login_missing');
 const token=get('INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN');
 if(token.length<32)deny('isolated_operator_token_missing');
 const originalPath=get('INSUREIT_AGENT_E_ORIGINAL_BINARY_PATH');
 if(!originalPath)deny('original_pdf_not_mounted');
 const bytes=readFileSync(originalPath);
 if(bytes.length<1024||bytes.subarray(0,5).toString('ascii')!=='%PDF-')deny('invalid_original_pdf');
 const expectedSha=check(get('INSUREIT_AGENT_E_INDEPENDENT_ORIGINAL_SHA256'),SHA,'independent_original_hash_missing').toLowerCase();
 if(createHash('sha256').update(bytes).digest('hex')!==expectedSha)deny('original_pdf_sha_mismatch');
 const backendPinned=get(intake.endsWith('41FF80')?'INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_41FF80':'INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_9A7F7D');
 if(!SHA.test(backendPinned)||backendPinned.toLowerCase()!==expectedSha)deny('independent_and_backend_pdf_hash_disagree');
 const documentId=check(get('INSUREIT_AGENT_E_CURRENT_DOCUMENT_ID'),/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i,'current_document_id_missing');
 const state=get('INSUREIT_AGENT_E_CURRENT_QUEUE_STATE'),fp=get('INSUREIT_AGENT_E_CURRENT_QUEUE_FINGERPRINT');
 if(state==='verified'){if(!SHA.test(fp))deny('current_queue_fingerprint_not_certified')}
 else if(state==='unsupported'){if(fp)deny('unexpected_legacy_queue_fingerprint')}
 else deny('current_queue_state_invalid');
 const n8nId=get(intake.endsWith('41FF80')?'INSUREIT_AGENT_D_N8N_EXECUTION_41FF80':'INSUREIT_AGENT_D_N8N_EXECUTION_9A7F7D');
 if(!/^[1-9][0-9]{0,14}$/.test(n8nId))deny('inactive_original_binary_execution_missing');
 if(get('INSUREIT_AGENT_D_N8N_API_KEY').length<20)deny('inactive_n8n_read_credential_missing');
 const pg=get('INSUREIT_AGENT_E_ISOLATED_PG_DSN');
 if(!pg)deny('isolated_database_read_dsn_missing');
 let db;try{db=new URL(pg)}catch{deny('isolated_database_read_dsn_invalid')}
 if(!['postgres:','postgresql:'].includes(db.protocol)||!db.username||!db.password)
   deny('unverified_isolated_database_target');
 if(local){
   if(!['127.0.0.1','localhost'].includes(db.hostname)||
      db.port!=='54322'||db.pathname!=='/postgres')
     deny('not_local_supabase_cli_database');
   const container='supabase_db_insureit-agent-d-disposable';
   const active=spawnSync('docker',['ps','--filter','name=^/'+container+'
}
export async function executeOriginalPdfNonMotorOnce(intake){
 const p=preflight(intake);
 // Never accept policy, customer, source or PDF values from an external caller.
 // Agent D retrieves its own original private Storage bytes, verifies original
 // SHA, checks real inactive n8n proof and authenticated IT operator/master.
 const resp=await fetch(new URL('/api/internal/ai-policy-onboarding/agent-d-nonmotor-isolated',p.url),{
  method:'POST',headers:{'Content-Type':'application/json','X-INSUREIT-AGENT-D-ISOLATED-TOKEN':p.token},
  body:JSON.stringify({intakeNumber:intake}),redirect:'error',signal:AbortSignal.timeout(90000)
 });
 const r=await resp.json().catch(()=>({ok:false,code:'isolated_application_response_invalid'}));
 if(!resp.ok||r?.ok!==true||!/^[a-f0-9-]{36}$/i.test(String(r.policyId??'')))
  deny('protected_application_denied_'+String(r?.code||resp.status).replace(/[^a-z0-9_]/gi,'').slice(0,60));
 const e=p.expected;
 const sql=`select count(*) from public.policies p join public.policy_intake_requests i on i.final_policy_id=p.id
 join public.customers c on c.id=p.customer_id
 join public.non_motor_policy_details n on n.policy_id=p.id
 join public.policy_premium_details m on m.policy_id=p.id
 join public.policy_payin_details paid on paid.policy_id=p.id
 join public.policy_payin_bills bill on bill.policy_id=p.id
 join public.policy_intermediary_payouts payout on payout.policy_id=p.id
 join public.policy_documents doc on doc.policy_id=p.id
 join public.policy_intake_documents current_doc on current_doc.id=doc.source_intake_document_id and current_doc.intake_id=i.id and current_doc.is_current=true
 join public.policy_intake_ai_auto_booking_attempts attempt on attempt.intake_id=i.id
 join public.intermediaries intermediary on intermediary.intermediary_code=p.intermediary_code
 join public.insurance_companies insurer on insurer.id=p.insurance_company_id and insurer.is_active=true
 join public.employees rm on rm.full_name=p.rm_name
 where p.id='${r.policyId}'::uuid and i.intake_number='${intake}' and i.status='completed'
 and attempt.state='booked' and attempt.policy_id=p.id and attempt.finished_at is not null
 and i.finalized_by_profile_id is not null and i.finalized_at is not null
 and doc.source_intake_id=i.id and doc.source_intake_document_id='${p.documentId}'::uuid
 and doc.document_type='policy_copy' and doc.storage_bucket=current_doc.storage_bucket
 and doc.storage_path=current_doc.storage_path and doc.file_size=current_doc.file_size
 and doc.mime_type='application/pdf' and doc.uploaded_by=i.finalized_by_profile_id
 and p.vehicle_id is null and p.status='active' and p.created_by=i.finalized_by_profile_id
 and length(trim(c.contact_name))>0
 and intermediary.intermediary_code=payout.intermediary_code
 and payout.commercial_status='needs_review' and paid.commercial_status='needs_review'
 and bill.status='Unbilled'
 and p.policy_type='${e.product}' and p.policy_product=case when '${e.product}'='Engineering' then 'Contractors Plant & Machinery' else 'Flexi Property' end and p.issuance_date='${e.issuance}'::date
 and p.insured_declared_value=${e.sum} and p.premium_amount=${e.gross}
 and m.net_premium=${e.net} and m.gst_amount=${e.igst} and m.gross_premium=${e.gross}
 and n.category='${e.product}' and n.sum_insured=${e.sum}
 and (n.additional_details->>'pdfSha256')='${get('INSUREIT_AGENT_E_INDEPENDENT_ORIGINAL_SHA256').toLowerCase()}'
 and (n.additional_details->>'igstPaise')::bigint=${Math.round(Number(e.igst)*100)}
 and (n.additional_details->>'roundingPaise')::int=${e.round}`;
 const pg=p.local
  ?spawnSync('docker',['exec','supabase_db_insureit-agent-d-disposable','psql','-X',
     '-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-At','-c',sql],
     {encoding:'utf8',timeout:30000,maxBuffer:8192})
  :spawnSync('psql',['-X','-v','ON_ERROR_STOP=1','-At','-d',p.pg,'-c',sql],
     {encoding:'utf8',timeout:30000,maxBuffer:8192,env:{...process.env,PGDATABASE:undefined}});
 if(pg.status!==0||pg.stdout?.trim()!=='1')deny('isolated_canonical_persistence_not_attested');
 return {intake,verified:true,protectedOriginalAndN8n:true,authenticatedApplication:true,canonicalPolicyFinanceDocumentAndLedger:true};
}
if(process.argv[1]?.endsWith('original-nonmotor-isolated-e2e.mjs')){
 executeOriginalPdfNonMotorOnce(process.argv[2]||'').then(()=>console.log('PASS: authentic original PDF through isolated application and persisted canonical records'))
  .catch(e=>{console.error('BLOCKED:',e.message);process.exitCode=2});
}
,
      '--format','{{.Names}}'],{encoding:'utf8',timeout:10000});
   if(active.status!==0||active.stdout?.trim()!==container)
     deny('exact_local_docker_container_missing');
   const nonce=get('INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE');
   const checkNonce=spawnSync('docker',['exec',container,'psql','-X','-U','postgres',
      '-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',
      "select public.agent_d_local_instance_attested_v1('"+nonce+"'::text)"],{
      encoding:'utf8',timeout:10000});
   if(checkNonce.status!==0||checkNonce.stdout?.trim()!=='t')
     deny('local_database_nonce_not_authenticated');
 }else if(db.hostname!==`db.${ref}.supabase.co`)
   deny('unverified_isolated_database_target');
 if(get('INSUREIT_AGENT_E_ONCE_APPROVED')!=='execute-once-in-isolated-runner')
   deny('isolated_once_execution_not_explicitly_selected');
 return {url,token,pg,local,documentId,expected:cases.get(intake)};
}
export async function executeOriginalPdfNonMotorOnce(intake){
 const p=preflight(intake);
 // Never accept policy, customer, source or PDF values from an external caller.
 // Agent D retrieves its own original private Storage bytes, verifies original
 // SHA, checks real inactive n8n proof and authenticated IT operator/master.
 const resp=await fetch(new URL('/api/internal/ai-policy-onboarding/agent-d-nonmotor-isolated',p.url),{
  method:'POST',headers:{'Content-Type':'application/json','X-INSUREIT-AGENT-D-ISOLATED-TOKEN':p.token},
  body:JSON.stringify({intakeNumber:intake}),redirect:'error',signal:AbortSignal.timeout(90000)
 });
 const r=await resp.json().catch(()=>({ok:false,code:'isolated_application_response_invalid'}));
 if(!resp.ok||r?.ok!==true||!/^[a-f0-9-]{36}$/i.test(String(r.policyId??'')))
  deny('protected_application_denied_'+String(r?.code||resp.status).replace(/[^a-z0-9_]/gi,'').slice(0,60));
 const e=p.expected;
 const sql=`select count(*) from public.policies p join public.policy_intake_requests i on i.final_policy_id=p.id
 join public.customers c on c.id=p.customer_id
 join public.non_motor_policy_details n on n.policy_id=p.id
 join public.policy_premium_details m on m.policy_id=p.id
 join public.policy_payin_details paid on paid.policy_id=p.id
 join public.policy_payin_bills bill on bill.policy_id=p.id
 join public.policy_intermediary_payouts payout on payout.policy_id=p.id
 join public.policy_documents doc on doc.policy_id=p.id
 join public.policy_intake_documents current_doc on current_doc.id=doc.source_intake_document_id and current_doc.intake_id=i.id and current_doc.is_current=true
 join public.policy_intake_ai_auto_booking_attempts attempt on attempt.intake_id=i.id
 join public.intermediaries intermediary on intermediary.intermediary_code=p.intermediary_code
 join public.insurance_companies insurer on insurer.id=p.insurance_company_id and insurer.is_active=true
 join public.employees rm on rm.full_name=p.rm_name
 where p.id='${r.policyId}'::uuid and i.intake_number='${intake}' and i.status='completed'
 and attempt.state='booked' and attempt.policy_id=p.id and attempt.finished_at is not null
 and i.finalized_by_profile_id is not null and i.finalized_at is not null
 and doc.source_intake_id=i.id and doc.source_intake_document_id='${p.documentId}'::uuid
 and doc.document_type='policy_copy' and doc.storage_bucket=current_doc.storage_bucket
 and doc.storage_path=current_doc.storage_path and doc.file_size=current_doc.file_size
 and doc.mime_type='application/pdf' and doc.uploaded_by=i.finalized_by_profile_id
 and p.vehicle_id is null and p.status='active' and p.created_by=i.finalized_by_profile_id
 and length(trim(c.contact_name))>0
 and intermediary.intermediary_code=payout.intermediary_code
 and payout.commercial_status='needs_review' and paid.commercial_status='needs_review'
 and bill.status='Unbilled'
 and p.policy_type='${e.product}' and p.policy_product=case when '${e.product}'='Engineering' then 'Contractors Plant & Machinery' else 'Flexi Property' end and p.issuance_date='${e.issuance}'::date
 and p.insured_declared_value=${e.sum} and p.premium_amount=${e.gross}
 and m.net_premium=${e.net} and m.gst_amount=${e.igst} and m.gross_premium=${e.gross}
 and n.category='${e.product}' and n.sum_insured=${e.sum}
 and (n.additional_details->>'pdfSha256')='${get('INSUREIT_AGENT_E_INDEPENDENT_ORIGINAL_SHA256').toLowerCase()}'
 and (n.additional_details->>'igstPaise')::bigint=${Math.round(Number(e.igst)*100)}
 and (n.additional_details->>'roundingPaise')::int=${e.round}`;
 const pg=spawnSync('psql',['-X','-v','ON_ERROR_STOP=1','-At','-d',p.pg,'-c',sql],{
  encoding:'utf8',timeout:30000,maxBuffer:8192,env:{...process.env,PGDATABASE:undefined}
 });
 if(pg.status!==0||pg.stdout?.trim()!=='1')deny('isolated_canonical_persistence_not_attested');
 return {intake,verified:true,protectedOriginalAndN8n:true,authenticatedApplication:true,canonicalPolicyFinanceDocumentAndLedger:true};
}
if(process.argv[1]?.endsWith('original-nonmotor-isolated-e2e.mjs')){
 executeOriginalPdfNonMotorOnce(process.argv[2]||'').then(()=>console.log('PASS: authentic original PDF through isolated application and persisted canonical records'))
  .catch(e=>{console.error('BLOCKED:',e.message);process.exitCode=2});
}
