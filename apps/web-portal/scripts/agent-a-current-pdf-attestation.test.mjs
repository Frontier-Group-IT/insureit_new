import assert from "node:assert/strict";
import {test} from "node:test";
import {createHash} from "node:crypto";
import {attestAgentACurrentPdf} from "../lib/agent-a-current-pdf-attestation.ts";
const bytes=new TextEncoder().encode("%PDF-1.4\nTEST ONLY\n%%EOF");
const base=()=>({
 intake:{id:"synthetic-intake",storage_bucket:"policy-documents",storage_path:"test/immutable.pdf"},
 document:{id:"synthetic-doc",intake_id:"synthetic-intake",is_current:true,
  storage_bucket:"policy-documents",storage_path:"test/immutable.pdf",
  file_size:bytes.byteLength,mime_type:"application/pdf"},
 queue:{document_id:"synthetic-doc",extraction_fingerprint:"a".repeat(64)},
 preview:{documentId:"synthetic-doc",fingerprint:"a".repeat(64)},
 download:async(bucket,path)=>{
  assert.equal(bucket,"policy-documents");assert.equal(path,"test/immutable.pdf");return bytes;
 },
});
test("hashes actual private source PDF bytes with immutable document identity",async()=>{
 const r=await attestAgentACurrentPdf(base());
 assert.equal(r.ok,true);assert.equal(r.sha256,createHash("sha256").update(bytes).digest("hex"));
});
const negative=[
 ["stale current document",{document:{...base().document,is_current:false}},"source_document_identity_mismatch"],
 ["mismatched source path",{intake:{...base().intake,storage_path:"test/changed.pdf"}},"source_document_identity_mismatch"],
 ["wrong parser preview",{preview:{...base().preview,fingerprint:"b".repeat(64)}},"source_verified_extraction_fingerprint_changed"],
 ["changed PDF size",{document:{...base().document,file_size:bytes.length+1}},"source_pdf_bytes_changed"],
 ["invalid mime",{document:{...base().document,mime_type:"text/plain"}},"source_pdf_metadata_invalid"],
 ["non PDF bytes",{download:async()=>new Uint8Array(bytes.map((x,i)=>i===0?0:x))},"source_pdf_bytes_changed"],
 ["private storage unavailable",{download:async()=>{throw Error("not found")}},"source_pdf_private_download_failed"],
];
for(const [title,overrides,reason] of negative)
 test(title,async()=>assert.deepEqual(await attestAgentACurrentPdf({...base(),...overrides}),{ok:false,reason}));
