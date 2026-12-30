import "server-only";
import { createCurrentIntakePdfSignedSource } from "@/lib/policy-intake-n8n-signed-source";
import { extractNativePdfTextPages } from "@/lib/policy-ocr-native-pdf";
import { assessSourceBoundUiicGcvSchedule, type GcvGvwSourceInput, type GcvGvwDecision } from "@/lib/policy-gcv-gvw-source-evidence.mjs";

const MAX_PDF_BYTES=15*1024*1024;
const MAX_NATIVE_PAGES=4;

/**
 * Additional original-PDF proof for exactly one certified United India GCV
 * layout. Called ONLY after the existing current-PDF/fingerprint/18-check
 * policy verification, and only with the separate GCV guard enabled.
 *
 * This does not change n8n, the parser output, the stored OCR fields/draft or
 * any policy/vehicle data. Other insurers/classes never fetch an extra PDF.
 */
export async function assessCurrentOriginalUiicGcvSchedule(input:{
  intakeId:string;
  currentDocumentId:string;
  source:GcvGvwSourceInput;
}):Promise<GcvGvwDecision>{
  if(input.source.parserId!=="united_india_gcv_native_pdf")
    return {status:"review",reason:"uiic_schedule_parser_not_certified"};
  if(input.source.checksPassed!==18||input.source.warnings.length!==0)
    return {status:"review",reason:"uiic_schedule_extraction_unverified"};

  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    // This existing helper requires an OPEN Intake, current private PDF,
    // matching document ID/bucket/path and trusted Supabase signed URL.
    const signed=await createCurrentIntakePdfSignedSource(
      input.intakeId,input.currentDocumentId);
    if(signed.documentId!==input.currentDocumentId)
      return {status:"review",reason:"uiic_current_pdf_identity_mismatch"};

    const response=await fetch(signed.signedUrl,{
      method:"GET",cache:"no-store",redirect:"error",
      signal:controller.signal,
    });
    if(!response.ok||!(response.headers.get("content-type")??"")
      .toLowerCase().includes("pdf"))
      return {status:"review",reason:"uiic_original_pdf_download_unavailable"};
    const declared=Number(response.headers.get("content-length")??0);
    if(!Number.isFinite(declared)||declared>MAX_PDF_BYTES)
      return {status:"review",reason:"uiic_original_pdf_size_invalid"};
    const reader=response.body?.getReader();
    if(!reader)return {status:"review",reason:"uiic_original_pdf_stream_missing"};
    const chunks:Uint8Array[]=[];
    let total=0;
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      total+=value.byteLength;
      if(total>MAX_PDF_BYTES){
        await reader.cancel();
        return {status:"review",reason:"uiic_original_pdf_size_exceeded"};
      }
      chunks.push(value);
    }
    if(total<32)return {status:"review",reason:"uiic_original_pdf_empty"};
    const pdf=new Uint8Array(total);
    let offset=0;
    for(const chunk of chunks){pdf.set(chunk,offset);offset+=chunk.length;}
    if(String.fromCharCode(...pdf.slice(0,5))!=="%PDF-")
      return {status:"review",reason:"uiic_original_pdf_signature_invalid"};

    // Native bounded text read; no OCR guesses and no PDF bytes persisted.
    const native=await extractNativePdfTextPages(pdf,{
      maxTextPages:MAX_NATIVE_PAGES,extendedTimeout:true,
    });
    return assessSourceBoundUiicGcvSchedule({
      ...input.source,pages:native.map(page=>page.text),
    });
  }catch{
    // No signed source URL, insurer PDF text or PII in any error/log.
    return {status:"review",reason:"uiic_original_pdf_verification_unavailable"};
  }finally{
    clearTimeout(timer);
  }
}
