/**
 * AGENT B -> AGENT D executable isolated canonical integration boundary.
 *
 * The trusted caller supplies ONLY protected server capabilities, never
 * request/form/browser assertions. No direct policy table inserts.
 * It invokes Agent D's existing candidate
 * public.agent_d_uiic_protected_finalize_v1 via RPC ONLY after current
 * Storage bytes == saved original inactive n8n SHA, verified queue parser,
 * authentic reviewer/operator/draft and evidence-bound field validation.
 *
 * This is DISABLED unless a distinct real nonproduction Supabase project and
 * explicitly enabled isolated runner are configured. Preview on production
 * database is blocked even when NODE_ENV=development.
 */
const REF='ilzhsfqqjyppzzvfscmh';
const HEX=/^[a-f0-9]{64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const CASES=Object.freeze({
 'PIR-261202-EF9191':{variant:'tp_motorcycle',parserId:'united_india_two_wheeler_tp_native_pdf',od:0,tp:714,cpa:0,net:714,cgst:64,sgst:64,igst:0,gross:842,exec:'4160'},
 'PIR-261202-0801B5':{variant:'tp_motorcycle',parserId:'united_india_two_wheeler_tp_native_pdf',od:0,tp:714,cpa:0,net:714,cgst:64,sgst:64,igst:0,gross:842,exec:'4162'},
 'PIR-261202-BC71C0':{variant:'tp_motorcycle',parserId:'united_india_two_wheeler_tp_native_pdf',od:0,tp:714,cpa:0,net:714,cgst:64,sgst:64,igst:0,gross:842,exec:'4161'},
 'PIR-261202-A76C08':{variant:'bundled_private_car',parserId:'united_india_private_car_bundled_native_pdf',od:26701,tp:10790,cpa:325,net:37816,cgst:0,sgst:0,igst:6807,gross:44623,exec:'4159'},
});
const deny=code=>({ok:false,code,booked:false});
function isolated(env){
 if(env?.VERCEL_ENV==='production'||env?.INSUREIT_AGENT_B_ISOLATED_UIIC_FINALIZE!=='enabled-in-isolated-test')return false;
 const ref=env.INSUREIT_AGENT_B_ISOLATED_SUPABASE_REF;
 if(!/^[a-z0-9]{20}$/.test(ref||'')||ref===REF)return false;
 try{
  const u=new URL(env.NEXT_PUBLIC_SUPABASE_URL||'');
  return u.protocol==='https:'&&u.hostname===ref+'.supabase.co'&&
    !u.username&&!u.password&&!u.search&&!u.hash&&(u.pathname==='/'||u.pathname==='');
 }catch{return false;}
}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&
 !Number.isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
export async function runAgentBUiicViaAgentDIsolated({
 intakeNumber,env,certifyOriginal,getAuthenticatedCanonicalHandoff,isolatedDb
}){
 const spec=CASES[intakeNumber];
 if(!spec)return deny('uiic_case_outside_exact_scope');
 if(!isolated(env))return deny('independent_nonproduction_database_not_configured');
 if(typeof certifyOriginal!=='function'||typeof getAuthenticatedCanonicalHandoff!=='function'||
   !isolatedDb||typeof isolatedDb.rpc!=='function')return deny('protected_server_capabilities_missing');
 const proof=await certifyOriginal(intakeNumber);
 if(!proof||proof.ok!==true||proof.independentCurrentStorageShaVerified!==true||
   proof.sourceAdmitted!==false||proof.autoBookAllowed!==false||
   proof.intakeNumber!==intakeNumber||!UUID.test(proof.documentId||'')||
   !HEX.test(proof.originalPdfSha256||'')||
   proof.originalExecutionId!==spec.exec||
   !Array.isArray(proof.pageEvidence)||proof.pageEvidence.length<1||
   !proof.pageEvidence.every((p,i)=>p.page===i+1&&p.chars>0&&HEX.test(p.textSha256||'')))
   return deny('independent_original_pdf_and_inactive_n8n_unverified');
 // An N8N original PDF extraction with 24/24 source checks is not an
 // admitted parser result. This gate prevents "green" review-only PDFs
 // from triggering even an isolated canonical booking.
 if(proof.parserId!==spec.parserId||
   !proof.parserRevision||!HEX.test(proof.processingFingerprint||''))
   return deny('uiic_parser_not_admitted_to_current_queue');
 // Must be returned by existing authenticated website worker, not a caller
 // JSON body. It resolves latest draft revision, exact current policy
 // number/master identity, previously claimed ledger and source field pages.
 const auth=await getAuthenticatedCanonicalHandoff(intakeNumber,proof);
 if(auth?.independentOriginalSourceMatched!==true||
   auth?.actorVerified!==true||auth?.existingAtomicClaimVerified!==true||
   !UUID.test(auth.operatorId||'')||!UUID.test(auth.intakeId||'')||
   !Number.isInteger(auth.expectedRevision)||auth.expectedRevision<1||
   !HEX.test(auth.sourceFieldDigest||'')||
   auth?.sourceFieldsIndependentlyVerified!==true||!auth?.source||
   typeof auth.payload!=='object'||auth.payload===null)
   return deny('authenticated_actor_draft_claim_or_field_evidence_missing');
 const s=auth.source;
 if(!validDate(s.issuanceDate)||!validDate(s.odFrom)||
   !validDate(s.odUpto)||!validDate(s.tpUpto)||
   (spec.variant==='bundled_private_car'&&s.cpaUpto!==s.odUpto)||
   (spec.variant==='tp_motorcycle'&&s.cpaUpto!==null)||
   s.odFrom>s.odUpto||s.odUpto>s.tpUpto||
   !s.policyNumber||!s.evidencePageLabelsVerified||
   !Object.keys(spec).every(k=>['exec','variant','parserId'].includes(k)||
     ((typeof s[k]==='number' || (typeof s[k]==='string' && /^\\d+(?:\\.\\d+)?$/.test(s[k]))) && Number(s[k])===spec[k])))
   return deny('insurer_source_premium_coverage_or_page_evidence_conflict');
 const src={
  intakeNumber,documentId:proof.documentId,operatorId:auth.operatorId,
  originalPdfSha256:proof.originalPdfSha256,
  extractionFingerprint:proof.processingFingerprint,
  parserId:proof.parserId,parserRevision:proof.parserRevision,
  productVariant:spec.variant,originalBinaryVerifiedByBackend:true,
  inactiveN8nWorkflowId:'Oum88IdV3q25yJwW',
  inactiveN8nExecutionId:proof.originalExecutionId,
  sourceFieldDigest:auth.sourceFieldDigest,
  policyNumber:s.policyNumber,issuanceDate:s.issuanceDate,
  odFrom:s.odFrom,odUpto:s.odUpto,tpUpto:s.tpUpto,
  cpaUpto:s.cpaUpto,od:spec.od,tp:spec.tp,cpa:spec.cpa,
  net:spec.net,cgst:spec.cgst,sgst:spec.sgst,igst:spec.igst,gross:spec.gross
 };
 // All mutation happens in Agent D's existing protected SQL finalizer.
 // Its row locks, current document fingerprint, policy copy and ledger
 // checks must pass; a failure keeps original source and intake unchanged.
 const r=await isolatedDb.rpc('agent_d_uiic_protected_finalize_v1',{
  p_intake_id:auth.intakeId,p_payload:auth.payload,
  p_expected_revision:auth.expectedRevision,p_source:src
 });
 if(r?.error||r?.data?.ok!==true||!UUID.test(r.data.policyId||''))
   return deny('agent_d_protected_finalizer_refused_or_not_installed');
 return {ok:true,booked:true,policyId:r.data.policyId,
  sourceDocumentId:proof.documentId,originalN8nExecutionId:proof.originalExecutionId};
}
