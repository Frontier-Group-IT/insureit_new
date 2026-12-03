import {createHash} from "node:crypto";

/** No DB writes. The caller must load metadata through server-side admin credentials,
 * not from user input. The current PDF bytes must be downloaded from private Storage.
 */
export type CurrentPdfAttestationInput = {
  intake: {id:string;storage_bucket:string;storage_path:string};
  document: {id:string;intake_id:string;is_current:boolean;storage_bucket:string;
    storage_path:string;file_size:number;mime_type:string|null};
  queue: {document_id:string;extraction_fingerprint:string};
  preview: {documentId:string;fingerprint:string};
  download: (bucket:string,path:string)=>Promise<Uint8Array>;
};
export type CurrentPdfAttestation =
  | {ok:true;sha256:string;byteLength:number;pdfBytes:Uint8Array}
  | {ok:false;reason:string};

export async function attestAgentACurrentPdf(
 input: CurrentPdfAttestationInput
):Promise<CurrentPdfAttestation>{
  const fail=(reason:string):CurrentPdfAttestation=>({ok:false,reason});
  const {intake,document,queue,preview}=input;
  if(!intake?.id||!document?.id||document.intake_id!==intake.id
    ||!document.is_current||!intake.storage_bucket||!intake.storage_path
    ||intake.storage_bucket!==document.storage_bucket
    ||intake.storage_path!==document.storage_path
    ||queue.document_id!==document.id||preview.documentId!==document.id)
    return fail("source_document_identity_mismatch");
  if(!/^[a-f0-9]{64}$/.test(queue.extraction_fingerprint)
    ||queue.extraction_fingerprint!==preview.fingerprint)
    return fail("source_verified_extraction_fingerprint_changed");
  if(document.mime_type!=="application/pdf"
    ||!Number.isSafeInteger(document.file_size)||document.file_size<8
    ||document.file_size>20*1024*1024)
    return fail("source_pdf_metadata_invalid");
  let bytes:Uint8Array;
  try {bytes=await input.download(document.storage_bucket,document.storage_path);}
  catch {return fail("source_pdf_private_download_failed");}
  if(!(bytes instanceof Uint8Array)||bytes.byteLength!==document.file_size
     ||String.fromCharCode(...bytes.subarray(0,5))!=="%PDF-")
    return fail("source_pdf_bytes_changed");
  return {ok:true,sha256:createHash("sha256").update(bytes).digest("hex"),
    byteLength:bytes.byteLength,pdfBytes:bytes};
}
