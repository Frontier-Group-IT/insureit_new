"use client";

import { isReuploadRejected } from "@/lib/operations-document-reupload-status";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, RefreshCw, UploadCloud, ChevronDown, FilePlus2, Shield, ShieldCheck, ShieldX, Trash2 } from "lucide-react";
import { uploadCustomerClaimDocument } from "@/app/customer/(protected)/claims/[id]/stage/[stage]/upload-action";
import { prepareClaimDocumentUpload, finalizeClaimDocumentUpload, cancelClaimDocumentUploads } from "@/app/claims/[id]/claim-document-upload-actions";
import { createSupabaseBrowserClient } from "@/lib/auth";
import motionStyles from "@/components/spot-survey/claim-document-motion.module.css";
import { ReplaceDocumentButton } from "@/components/spot-survey/replace-document-button";
import { ClaimDocumentDeleteConfirmation } from "@/components/claim-manager/claim-document-delete-confirmation";
import { ClaimStageErrorDialog } from "@/components/claim-manager/claim-stage-error-dialog";
import { deleteVerifiedSpotSurveyDocument } from "@/app/claims/[id]/spot-survey-actions";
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
  const [expanded, setExpanded] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkshopBillDocument | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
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

  if (mode === "operations" && compact) {
    const allVerified = files.length > 0 && files.every(file => file.verification_status === "verified");
    const rejectedCount = files.filter(isReuploadRejected).length;
    const multiple = files.length > 1;
    const showRows = files.length === 1 || (multiple && expanded);
    const contentId = "billing-document-group-" + claimId;
    const confirmDelete = async () => {
      if (!deleteTarget || readonly || deletePending) return;
      setDeletePending(true);
      try {
        const result = await deleteVerifiedSpotSurveyDocument(claimId, deleteTarget.id);
        if (!result.ok) setDeleteError(result.message || "Document could not be deleted.");
        else { setDeletedIds(previous => [...previous, deleteTarget.id]); router.refresh(); }
      } catch { setDeleteError("Document could not be deleted."); }
      finally { setDeletePending(false); setDeleteTarget(null); }
    };
    return <article data-operations-billing-category className={`${motionStyles.card} min-w-0 rounded-xl border bg-white ${files.length ? "p-2.5" : "px-2.5 py-2"} shadow-[0_6px_16px_rgba(7,29,73,0.028)] ${allVerified ? `border-green-200 ${motionStyles.verified}` : rejectedCount ? "border-red-200" : "border-[#E2EAF4]"}`}>
      <div className={`flex items-center justify-between gap-2 ${showRows ? "mb-2" : ""}`}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <img src="/assets/customer-claim/stages/billing.png" alt="" className="h-[25px] w-[25px] shrink-0 object-contain" />
          {multiple ? <><button type="button" aria-expanded={expanded} aria-controls={contentId} onClick={() => setExpanded(value => !value)} className="min-w-0 truncate rounded-lg text-left text-[13px] font-semibold leading-tight text-[#071D49] focus-visible:ring-2 focus-visible:ring-[#2563EB]/30">Final Workshop Bill</button><span className="shrink-0 rounded-md bg-[#EAF2FF] px-1.5 py-0.5 text-[10px] font-bold text-[#174EA6]">{files.length} files</span></> : <h2 className="truncate text-[13px] font-semibold leading-tight text-[#071D49]">Final Workshop Bill</h2>}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {!readonly ? <><input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label="Choose final workshop bill" className="sr-only" onChange={event => selectFile(event.target.files?.[0])}/><button type="button" disabled={pending} aria-label="Upload new Final Workshop Bill" title={pending ? "Uploading…" : "Upload new Final Workshop Bill"} onClick={() => { replacementId.current = null; input.current?.click(); }} className="grid h-7 w-7 shrink-0 place-items-center p-0 text-[#2563EB] hover:text-[#174EA6] focus-visible:outline-2 disabled:opacity-50"><FilePlus2 aria-hidden="true" size={16} strokeWidth={2}/></button></> : null}
          {allVerified ? <span className="rounded-full border border-green-200 bg-green-50 px-1.5 py-0.5 text-[9px] font-semibold text-green-700">Verified</span> : rejectedCount ? <span className="rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-[9px] font-semibold text-red-700">Re-upload Requested</span> : files.length === 1 && !readonly ? <div className="w-16"><VerifyDocumentButton claimId={claimId} documentId={files[0].id}/></div> : <span className="rounded-full border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">{files.length ? "Pending" : "Not uploaded"}</span>}
        </div>
      </div>
      <div id={contentId} className="space-y-2">
      {showRows ? files.map(file => {
        const verified = file.verification_status === "verified";
        const rejected = isReuploadRejected(file);
        const Icon = rejected ? ShieldX : verified ? ShieldCheck : Shield;
        const name = file.file_name || "Final workshop bill";
        return <div key={file.id} className={`min-w-0 rounded-lg border px-3 py-2 transition ${rejected ? "border-red-200 bg-red-50/70" : verified ? "border-green-200 bg-green-50/75" : "border-[#E2EAF4] bg-white/80"}`}>
          <div className="flex min-w-0 items-center gap-2">
            <div className="grid h-8 w-8 shrink-0 place-items-center"><Icon aria-hidden="true" className={`h-5 w-5 ${rejected ? "text-red-600" : verified ? "text-green-600" : "text-[#2563EB]"}`} strokeWidth={2.2}/></div>
            <a href={openFile(file.id)} target="_blank" rel="noopener noreferrer" title={name} className="block min-w-0 flex-1 truncate text-[11px] font-semibold text-[#071D49] hover:text-[#174EA6]">{name}</a>
            <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
              {!readonly ? <><button type="button" aria-label="Delete document" title="Delete document" disabled={deletePending} onClick={() => setDeleteTarget(file)} className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500/30"><Trash2 aria-hidden="true" size={16}/></button><RequestCustomerDocumentReuploadButton claimId={claimId} documentId={file.id} fileName={name}/><ReplaceDocumentButton claimId={claimId} customerId="" documentId={file.id} documentType={documentType} label={documentType} actionLabel="Replace" iconOnly/></> : null}
              {!readonly && !verified && !rejected && (multiple || rejectedCount > 0) ? <div className="w-16 shrink-0"><VerifyDocumentButton claimId={claimId} documentId={file.id}/></div> : null}
              {rejected ? <button type="button" aria-label="Toggle rejection reason" aria-expanded={openReasons.has(file.id)} aria-controls={`bill-rejection-reason-${file.id}`} onClick={() => setOpenReasons(previous => {const next = new Set(previous); if(next.has(file.id)) next.delete(file.id); else next.add(file.id); return next;})} className="grid h-8 w-7 shrink-0 place-items-center rounded-md text-red-700"><ChevronDown size={16}/></button> : null}
            </div>
          </div>
          {rejected && openReasons.has(file.id) ? <p id={`bill-rejection-reason-${file.id}`} className="mt-1 whitespace-pre-wrap break-words text-[11px] text-red-700">{file.rejection_reason || "Awaiting replacement"}</p> : null}
        </div>;
      }) : multiple ? <p className="text-[10px] text-slate-600">{files.filter(file => file.verification_status === "verified").length} Verified · {files.length - files.filter(file => file.verification_status === "verified").length - rejectedCount} Pending · {rejectedCount} Re-upload</p> : null}
      </div>
      {pending ? <p role="status" className="mt-1 text-[11px] text-[#174EA6]">Uploading…</p> : null}
      {message ? <p role="alert" className="mt-1 text-[11px] text-[#B42318]">{message}</p> : null}
      {deleteTarget ? <ClaimDocumentDeleteConfirmation filename={deleteTarget.file_name || documentType} pending={deletePending} onCancel={() => setDeleteTarget(null)} onConfirm={() => void confirmDelete()}/> : null}
      <ClaimStageErrorDialog message={deleteError} onClose={() => setDeleteError(null)}/>
    </article>;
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
