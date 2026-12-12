import type { ReactNode } from "react";
import { CustomerClaimMultipleUpload } from "./customer-claim-multiple-upload";
import { CustomerClaimCompactDocument, type CustomerClaimFile } from "./customer-claim-compact-document";

const definitions=[
  {label:"Accident Photo",type:"Accident Photo",accept:".pdf,.jpg,.jpeg,.png,.webp,.heic"},
  {label:"RC Copy",type:"RC Copy",accept:".pdf,.jpg,.jpeg,.png,.webp,.heic"},
  {label:"Insurance Copy",type:"Insurance Copy",accept:".pdf,.jpg,.jpeg,.png,.webp,.heic"},
  {label:"Driver Licence",type:"Driver Licence",accept:".pdf,.jpg,.jpeg,.png,.webp,.heic"},
  {label:"GR / Load Bill",type:"GR / Load Bill",accept:".pdf,.jpg,.jpeg,.png,.webp,.heic"},
  {label:"Accident Video",type:"Accident Video",accept:"video/mp4,video/quicktime,video/webm"},
];
const normalize=(s:string)=>s.trim().toLowerCase().replace(/[^a-z0-9]/g,"");
function match(type:string, expected:string) {
  return normalize(type)===normalize(expected) ||
    (expected==="Incident Voice Note"&&["audio","voicenote","incidentaudio"].includes(normalize(type))) ||
    (expected==="Accident Photo"&&["spotphoto","accidentphotos"].includes(normalize(type)));
}

export function CustomerClaimEvidenceWorkspace({documents,claimId,accountId,stage,returnToSpotIntimation=false,allowUpload=true,onlyUploaded=false,canReusePolicyCopy=false,reuploadDocumentType,reuploadRequestId,voiceNote,compactPairedLayout=false}:{
documents:CustomerClaimFile[];claimId:string;accountId:string;stage:string;returnToSpotIntimation?:boolean;allowUpload?:boolean;onlyUploaded?:boolean;canReusePolicyCopy?:boolean;reuploadDocumentType?:string|null;reuploadRequestId?:string|null;voiceNote?:ReactNode;compactPairedLayout?:boolean
}) {
  // Bulk uploads are stored as Other Document; category-specific uploads stay in their own cards.
  const multipleDocuments = documents.filter(doc => normalize(doc.document_type) === "otherdocument");
  return <section className="overflow-hidden rounded-2xl border border-[#D9E3F0] bg-white">
    <header className="border-b border-[#D9E3F0] px-4 py-3"><h2 className="text-[17px] font-semibold text-[#071D49]">{stage==="spot_intimation" ? "Document Verification" : "Claim Documents"}</h2></header>
    <div className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-3">
      {definitions.filter(item=>!onlyUploaded||documents.some(doc=>match(doc.document_type,item.type))).sort((a,b)=>stage==="spot_intimation" ? Number(documents.some(doc=>match(doc.document_type,b.type)))-Number(documents.some(doc=>match(doc.document_type,a.type))) : 0).map(item=><CustomerClaimCompactDocument key={item.type} label={item.label} type={item.type} accept={item.accept} documents={documents.filter(doc=>match(doc.document_type,item.type))} claimId={claimId} accountId={accountId} stage={stage} returnToSpotIntimation={returnToSpotIntimation} reuploadTarget={Boolean(reuploadRequestId && reuploadDocumentType && match(item.type,reuploadDocumentType))} reuploadRequestId={reuploadRequestId && reuploadDocumentType && match(item.type,reuploadDocumentType) ? reuploadRequestId : undefined} allowUpload={(allowUpload && item.type !== "Incident Voice Note") || Boolean(reuploadRequestId && reuploadDocumentType && match(item.type,reuploadDocumentType))} canReusePolicyCopy={item.type === "Insurance Copy" && canReusePolicyCopy}/>)}
      {reuploadRequestId && reuploadDocumentType && normalize(reuploadDocumentType)!=="otherdocument" && !definitions.some(item=>match(item.type,reuploadDocumentType)) ?
        <CustomerClaimCompactDocument label={reuploadDocumentType} type={reuploadDocumentType} documents={documents.filter(doc=>match(doc.document_type,reuploadDocumentType))}
          claimId={claimId} accountId={accountId} stage={stage} reuploadTarget reuploadRequestId={reuploadRequestId} allowUpload/> : null}
    </div>
    <div className={compactPairedLayout && voiceNote ? "grid min-w-0 gap-2 px-3 pb-3 lg:grid-cols-2 lg:items-start" : voiceNote ? "grid min-w-0 gap-3 px-3 pb-3 lg:grid-cols-2 lg:items-stretch" : "px-3 pb-3"}>
      {(allowUpload || multipleDocuments.length > 0 || Boolean(voiceNote)) ? <div id={reuploadDocumentType && normalize(reuploadDocumentType)==="otherdocument" ? "claim-reupload-target" : undefined} className="min-w-0 h-full">
        <CustomerClaimMultipleUpload documents={multipleDocuments} claimId={claimId} accountId={accountId} stage={stage} allowUpload={allowUpload || Boolean(reuploadRequestId && reuploadDocumentType && normalize(reuploadDocumentType)==="otherdocument")} reuploadRequestId={reuploadDocumentType && normalize(reuploadDocumentType)==="otherdocument" ? reuploadRequestId : null} returnToSpotIntimation={returnToSpotIntimation} pairedLayout={Boolean(voiceNote)} compactPairedLayout={compactPairedLayout}/>
      </div> : null}
      {voiceNote ? <div className="min-w-0 h-full">{voiceNote}</div> : null}
    </div>
  </section>;
}
