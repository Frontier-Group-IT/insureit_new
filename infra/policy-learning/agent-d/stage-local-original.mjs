/**
 * Stage an approved authentic PDF into the PRIVATE local Supabase Storage
 * bucket after an out-of-band SHA and immutable local intake/document lookup.
 * NEVER creates intake/customer/queue records or writes to a live service.
 *
 * node stage-local-original.mjs /private/manifest.json
 * Manifest is PRIVATE and must be exported from authorized current source:
 * {intakeNumber,documentId,intakeId,pdfPath,expectedSha256}
 */
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {resolve,dirname,sep} from 'node:path';
import {createClient} from '@supabase/supabase-js';
const fail=code=>{throw Error('agent_d_stage_'+code)};
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(url!=='http://127.0.0.1:54321'||!key)fail('local_supabase_env_missing');
const filename=process.argv[2];if(!filename)fail('private_manifest_required');
const repo=resolve(import.meta.dirname,'../../..');
const privateRoot=realpathSync(resolve(repo,'.agent-d-disposable/private'));
const manifestPath=realpathSync(filename);
if(!manifestPath.startsWith(privateRoot+sep))fail('manifest_outside_private_workspace');
const m=JSON.parse(readFileSync(manifestPath,'utf8'));
const allowed=new Set(['PIR-261202-41FF80','PIR-261202-9A7F7D']);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const sha=/^[a-f0-9]{64}$/;
if(!allowed.has(m.intakeNumber)||!uuid.test(m.intakeId)||!uuid.test(m.documentId)||
   !sha.test(m.expectedSha256))fail('manifest_source_identity_invalid');
const pdf=realpathSync(resolve(dirname(manifestPath),m.pdfPath));
if(!pdf.startsWith(privateRoot+sep))fail('pdf_outside_private_workspace');
const bytes=readFileSync(pdf);
if(bytes.length<1024||bytes.length>15_000_000||
   bytes.subarray(0,5).toString('ascii')!=='%PDF-'||
   createHash('sha256').update(bytes).digest('hex')!==m.expectedSha256)
  fail('original_binary_independent_sha_missing_or_wrong');
const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const runtime=await admin.rpc('agent_d_local_instance_attested_v1',{
 p_nonce:process.env.INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE
});
if(runtime.error||runtime.data!==true)fail('local_database_attestation_mismatch');
const {data:intakes,error:ir}=await admin.from('policy_intake_requests')
 .select('id,intake_number,storage_bucket,storage_path,final_policy_id')
 .eq('intake_number',m.intakeNumber).limit(2);
if(ir||intakes?.length!==1||intakes[0].id!==m.intakeId||intakes[0].final_policy_id)
 fail('original_intake_missing_or_booked');
const {data:docs,error:dr}=await admin.from('policy_intake_documents')
 .select('id,intake_id,is_current,storage_bucket,storage_path,file_size,mime_type')
 .eq('intake_id',m.intakeId).eq('is_current',true).limit(2);
const d=docs?.[0];
if(dr||docs?.length!==1||d.id!==m.documentId||d.is_current!==true||
   d.storage_bucket!=='policy-documents'||d.storage_bucket!==intakes[0].storage_bucket||
   d.storage_path!==intakes[0].storage_path||d.file_size!==bytes.length||
   d.mime_type!=='application/pdf'||!d.storage_path.startsWith('intakes/'+m.intakeId+'/'))
 fail('source_document_and_storage_lineage_invalid');
const upload=await admin.storage.from(d.storage_bucket).upload(d.storage_path,bytes,{
 contentType:'application/pdf',upsert:false});
if(upload.error){
 // Idempotence is allowed ONLY for byte-identical original, never upsert.
 const current=await admin.storage.from(d.storage_bucket).download(d.storage_path);
 if(current.error||!current.data)fail('private_original_storage_unavailable');
 const existing=Buffer.from(await current.data.arrayBuffer());
 if(existing.length!==bytes.length||
    createHash('sha256').update(existing).digest('hex')!==m.expectedSha256)
  fail('existing_original_storage_bytes_conflict');
}
console.log('PASS: independent original PDF SHA + local current document + private Storage binary parity');
