"use client";

import { isReuploadRejected } from "@/lib/operations-document-reupload-status";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, RefreshCw, UploadCloud, ChevronDown } from "lucide-react";
import { uploadCustomerClaimDocument } from "@/app/customer/(protected)/claims/[id]/stage/[stage]/upload-action";
import { prepareClaimDocumentUpload, finalizeClaimDocumentUpload, cancelClaimDocumentUploads } from "@/app/claims/[id]/claim-document-upload-actions";
import { createSupabaseBrowserClient } from "@/lib/auth";
import { VerifyDocumentButton } from "@/components/spot-survey/verify-buttons";
import { RequestCustomerDocumentReuploadButton } from "@/components/spot-survey/request-customer-document-reupload-button";
import { CustomerSpotAttachmentDelete } from "@/components/customer-portal/customer-spot-attachment-delete";
import { deleteCustomerClaimStageDocument } from "@/app/customer/(protected)/claims/[id]/stage/[stage]/delete-document-action";

export type WorkshopBillDocument = { id: string; superseded_by_document_id?: string | null; file_name?: string | null; verification_status?: string | null; rejection_reason?: string | null };
type Props = { mode: "customer" | "operations"; claimId: string; accountId?: string; documents: WorkshopBillDocument[]; readonly?: boolean; compact?: boolean; reuploadRequestId?: string | null };
const documentType = "Final Workshop Bill";
const maxFileSize = 5 * 1024 * 1024;

export function ExternalClaimBillUpload({ mode, claimId, accountId, documents, readonly = false, compact = false, reuploadRequestId }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const replacementId = useRef<string | null>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [openReasons,setOpenReasons]=useState<Set<string>>(()=>new Set());
  const [recent, setRecent] = useState<WorkshopBillDocument[]>([]);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const files = [...recent, ...documents.filter(doc => !recent.some(item => item.id === doc.id))].filter(doc => !deletedIds.includes(doc.id) && !doc.superseded_by_document_id);
  const openFile = (id: string) => mode === "customer"
    ? "/customer/claim-documents/" + encodeURIComponent(id) + "/open?account=" + encodeURIComponent(accountId ?? "") + "&claim=" + encodeURIComponent(claimId)
    : "/claim-documents/" + encodeURIComponent(id) + "/open";

  function selectFile(file?: File) {
    if (!file || pending || readonly) return;
    if (!/\.(pdf|jpe?g|png)$/i.test(file.name) || !["application/pdf","image/jpeg","image/png"].includes(file.type)) {
      setMessage("Select a PDF, JPG or PNG workshop bill."); return;
    }
    if (file.size <= 0 || file.size > maxFileSize) { setMessage("The workshop bill must be 5 MB or smaller."); return; }
    const replacingDocumentId = replacementId.current;
    replacementId.current = null;
    setMessage("");
    startTransition(async () => {
      try {
        if (mode === "customer") {
          if (!accountId) throw new Error("Customer account is missing.");
          const form = new FormData();
          form.set("account", accountId);
          form.set("claim", claimId);
          form.set("stage", "billing");
          form.set("type", documentType);
          if (reuploadRequestId) form.set("reupload_request", reuploadRequestId);
          if (replacingDocumentId) form.set("replacement_document_id", replacingDocumentId);
          form.set("file", file);
          const result = await uploadCustomerClaimDocument({ error: null }, form);
          if (result.error) throw new Error(result.error);
          if (result.uploaded) setRecent(previous => [result.uploaded!, ...previous.filter(doc => doc.id !== result.uploaded!.id)]);
          if (replacingDocumentId && result.uploaded && replacingDocumentId !== result.uploaded.id) {
            const removed = await deleteCustomerClaimStageDocument(accountId, claimId, replacingDocumentId, "billing");
            if (removed.ok) setDeletedIds(previous => [...previous, replacingDocumentId]);
            else setMessage("New bill uploaded, but the previous bill could not be removed. " + removed.message);
          }
        } else {
          const prepared = await prepareClaimDocumentUpload(claimId, documentType, { name: file.name, size: file.size, type: file.type });
          const slot = prepared.uploads?.[0];
          if (!prepared.ok || !slot) throw new Error(prepared.message ?? "Could not prepare bill upload.");
          try {
            const uploaded = await createSupabaseBrowserClient().storage.from("claim-documents").uploadToSignedUrl(slot.path, slot.token, file, { contentType: file.type });
            if (uploaded.error) throw new Error(uploaded.error.message);
            const saved = await finalizeClaimDocumentUpload(claimId, documentType, { path: slot.path, fileName: slot.fileName, documentType: slot.documentType });
            if (!saved.ok) throw new Error(saved.message ?? "Could not save workshop bill.");
          } catch (error) {
            try { await cancelClaimDocumentUploads(claimId, [slot.path]); } catch { /* best-effort cleanup */ }
            throw error;
          }
        }
        setMessage("");
        router.refresh();
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Unable to upload workshop bill.");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  }

  const compactBilling = compact;
  return <div id={reuploadRequestId ? "claim-reupload-target" : undefined} tabIndex={reuploadRequestId ? -1 : undefined} className={`min-w-0 text-left ${reuploadRequestId ? "rounded-lg ring-2 ring-[#E2A64C] bg-[#FFF9EF]" : ""}`}>
    <p className={compactBilling ? "mb-1 text-[9px] font-semibold uppercase leading-4 tracking-[0.01em] text-[#174EA6]" : "mb-1.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-[#5673B0]"}>Bill Upload</p>
    <div className={compactBilling ? "min-w-0 overflow-hidden rounded-md border border-[#D9E3F0] bg-white" : "min-w-0 overflow-hidden rounded-2xl border-2 border-[#DFE5ED] bg-[#F8FAFD]"}>
      <div className={compactBilling ? "flex h-[34px] min-w-0 items-center gap-1.5 px-1.5" : "flex min-h-[76px] items-center gap-2 px-3 py-2"}>
      <img src="/assets/customer-claim/stages/billing.png" alt="" className={compactBilling ? "hidden h-7 w-7 shrink-0 object-contain sm:block" : "h-12 w-12 shrink-0 object-contain"} />
      <div className="min-w-0 flex-1">
        <p className={compactBilling ? "truncate whitespace-nowrap text-[10px] font-semibold text-[#102B54]" : "text-[12px] font-semibold text-[#102B54]"}>Upload final workshop bill</p>
        {!compactBilling ? <p className="text-[10px] text-[#718096]">PDF, JPG, PNG</p> : null}
      </div>
      {!readonly ? <>
        <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label="Choose final workshop bill" className="sr-only" onChange={event => selectFile(event.target.files?.[0])} />
        <button type="button" disabled={pending} onClick={() => { replacementId.current = null; input.current?.click(); }} className={compactBilling ? "flex h-[26px] shrink-0 items-center gap-1 whitespace-nowrap rounded bg-[#164A9F] px-2 text-[10px] font-semibold text-white disabled:opacity-50" : "flex shrink-0 items-center gap-1 rounded-xl bg-[#164A9F] px-4 py-3 text-[12px] font-semibold text-white disabled:opacity-50"}><UploadCloud className="h-3.5 w-3.5"/>{pending ? "Uploading…" : "Choose File"}</button>
      </> : null}
      </div>
      {files.length ? <div className="space-y-1 border-t border-[#E2EAF4] px-2 py-1.5">{files.map(file=><div key={file.id} className="min-w-0"><div className="flex min-w-0 items-center justify-between gap-2"><a href={openFile(file.id)} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-1 text-[11px] text-[#155EEF] underline"><FileText className="h-3.5 w-3.5 shrink-0"/><span className="truncate">{file.file_name || "Final workshop bill"}</span></a>{mode === "customer" && !readonly && accountId && file.verification_status === "pending" ? <button type="button" disabled={pending} aria-label={`Replace ${file.file_name || "Final workshop bill"}`} title="Replace file" onClick={() => { replacementId.current = file.id; input.current?.click(); }} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#164A9F] hover:bg-[#EEF4FF] focus-visible:outline-2 focus-visible:outline-[#164A9F] disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /></button> : null}{mode === "customer" && !readonly && accountId && file.verification_status === "pending" ? <CustomerSpotAttachmentDelete accountId={accountId} claimId={claimId} documentId={file.id} fileName={file.file_name || "Final workshop bill"} stage="billing" onDeleted={id=>setDeletedIds(previous=>[...previous,id])} /> : null}{mode === "operations" && !readonly ? <RequestCustomerDocumentReuploadButton claimId={claimId} documentId={file.id} fileName={file.file_name || "Final workshop bill"} /> : null}{mode === "operations" && file.verification_status !== "verified" && !isReuploadRejected(file) ? <div className="w-16 shrink-0"><VerifyDocumentButton claimId={claimId} documentId={file.id} /></div> : null}{mode === "operations" && isReuploadRejected(file) ? <span className="text-[10px] font-semibold text-red-700">Re-upload Requested</span> : null}{file.verification_status === "verified" ? <span className="text-[10px] font-semibold text-emerald-700">Verified</span> : null}{mode === "operations" && isReuploadRejected(file) ? <button type="button" aria-label={openReasons.has(file.id)?"Hide rejection reason":"View rejection reason"} title="Toggle rejection reason" aria-expanded={openReasons.has(file.id)} aria-controls={`bill-rejection-reason-${file.id}`} onClick={()=>setOpenReasons(previous=>{const next=new Set(previous);if(next.has(file.id))next.delete(file.id);else next.add(file.id);return next;})} className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2"><ChevronDown aria-hidden="true" size={16} className={openReasons.has(file.id)?"rotate-180":""}/></button>:null}</div>{mode === "operations" && isReuploadRejected(file) && openReasons.has(file.id)?<p id={`bill-rejection-reason-${file.id}`} className="mt-1 whitespace-pre-wrap break-words text-[11px] text-red-700">{file.rejection_reason || "Awaiting replacement"}</p>:null}</div>)}</div> : null}
    </div>
    {message ? <p role="alert" className="mt-1 text-[11px] text-[#B42318]">{message}</p> : null}
  </div>;
}
