"use client";

import Link from "next/link";
import { isReuploadRejected } from "@/lib/operations-document-reupload-status";
import motionStyles from "./claim-document-motion.module.css";
import { ClaimDocumentDeleteConfirmation } from "@/components/claim-manager/claim-document-delete-confirmation";
import { ClaimStageErrorDialog } from "@/components/claim-manager/claim-stage-error-dialog";
import Image from "next/image";
import { Shield, ShieldCheck, ShieldX, ChevronDown, Trash2, Mic, Video } from "lucide-react";
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { ClaimDocumentCollapsedStatus } from "@/components/claim-manager/claim-document-collapsed-status";
import { ReplaceDocumentButton } from "./replace-document-button";
import { RequestCustomerDocumentReuploadButton } from "./request-customer-document-reupload-button";
import { VerificationActionButton } from "./verification-action-button";
import { deleteVerifiedSpotSurveyDocument } from "@/app/claims/[id]/spot-survey-actions";
import { useRouter } from "next/navigation";

type DocumentRow = {
  id: string;
  document_type: string | null;
  file_name: string;
  verification_status: "pending" | "verified" | "rejected";
  rejection_reason: string | null;
  created_at: string | null;
  signedUrl?: string | null;
};

type VerificationRow = {
  id: string;
  claim_id: string;
  document_id: string | null;
  document_type: string;
  verification_type: "rc" | "insurance" | "document" | "detail";
  incident_date: string | null;
  is_valid: boolean;
  invalid_reason: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
};

export type BulkDocumentGroupItem = {
  key: string;
  number: number;
  title: string;
  icon: string;
  accent: string;
  documentType: string;
  document?: DocumentRow | null;
  documents: DocumentRow[];
};

type ClaimContext = {
  id: string;
  customer_id: string;
  accident_at?: string | null;
  policies: { start_date?: string | null; end_date?: string | null } | null;
};

export function BulkDocumentVerificationGroup({ item, claim, verifications, hideUpload = false, showAudioPlayer = false, operationsArtwork = false, audioControls }: { item: BulkDocumentGroupItem; claim: ClaimContext; verifications: VerificationRow[]; hideUpload?:boolean; showAudioPlayer?:boolean; operationsArtwork?:boolean; audioControls?: { actions: ReactNode; footer: ReactNode } }) {
  const integratedAudio = item.key === "audio" && showAudioPlayer && Boolean(audioControls);
  const selectableIds = useMemo(
    () => item.documents
      .filter((document) => !isDocumentVerified(document, verifications) && (document.verification_status !== "rejected" || isLegacyAdditionalUpload(document)))
      .map((document) => document.id),
    [item.documents, verifications],
  );
  const selectableKey = selectableIds.join("|");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const allowed = new Set(selectableIds);
    setSelectedIds((previous) => new Set(Array.from(previous).filter((id) => allowed.has(id))));
  }, [selectableKey]);

  const selectedDocumentIds = selectableIds.filter((id) => selectedIds.has(id));
  const selectedDocumentId = selectedDocumentIds[0] ?? null;
  const selectedVerification = selectedDocumentId ? verifications.find((verification) => verification.document_id === selectedDocumentId && verification.details) : undefined;
  const groupPrefillVerification = selectedVerification ?? verifications.find((verification) => item.documents.some((document) => document.id === verification.document_id) && verification.details && verification.is_valid);
  const verifiedFileCount = item.documents.filter((document) => isDocumentVerified(document, verifications)).length;
  const rejectedFileCount = item.documents.filter(isReuploadRejected).length;
  const pendingFileCount = item.documents.length - verifiedFileCount - rejectedFileCount;
  const allVerified = item.documents.length > 0 && verifiedFileCount === item.documents.length;
  const hasNoFiles = item.documents.length === 0;
  const hasSingleFile = item.documents.length === 1;
  const hasMultipleFiles = item.documents.length > 1;
  const showDocumentRows = hasSingleFile || (hasMultipleFiles && isExpanded);
  const contentId = `claim-document-group-${claim.id}-${item.key}`;
  const toggleExpanded = () => {
    if (hasMultipleFiles) setIsExpanded((expanded) => !expanded);
  };
  const handleCardClick = (event: MouseEvent<HTMLElement>) => {
    if (!hasMultipleFiles) return;
    const target = event.target;
    if (target instanceof Element && target.closest("button, a, input, label, select, textarea, audio")) return;
    toggleExpanded();
  };

  const compactSavedAudio = integratedAudio && hasSingleFile;
  const verificationControls = <>
          {integratedAudio ? audioControls?.actions : null}
          {allVerified && hasMultipleFiles ? (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); setIsExpanded(true); }}
              title="Verified — choose an individual document below to reverify"
              aria-label={`Verified ${item.title}; show files to reverify`}
              className="rounded-full border border-green-200 bg-green-50 px-1.5 py-0.5 text-[9px] font-semibold text-green-700 hover:bg-green-100"
            >Verified</button>
          ) : allVerified && hasSingleFile ? (
            <div title="Click to reverify this document" className="rounded-full border border-green-200 bg-green-50 hover:bg-green-100">
              <VerificationActionButton
                claimId={claim.id}
                documentIds={[item.documents[0].id]}
                itemKey={item.key}
                incidentDate={claim.accident_at}
                policyStartDate={claim.policies?.start_date}
                policyEndDate={claim.policies?.end_date}
                variant="header"
                reverify
                prefillDetails={verifications.find((verification) => verification.document_id === item.documents[0].id && verification.is_valid)?.details ?? null}
              />
            </div>
          ) : rejectedFileCount > 0 && selectableIds.length === 0 ? null : (
            <VerificationActionButton
              claimId={claim.id}
              documentIds={selectedDocumentIds}
              itemKey={item.key}
              incidentDate={claim.accident_at}
              policyStartDate={claim.policies?.start_date}
              policyEndDate={claim.policies?.end_date}
              disabled={false}
              variant="header"
              attention={selectableIds.length > 0}
              prefillDetails={groupPrefillVerification?.details ?? null}
            />
          )}
  </>;

  const documentRows = (
    <>
      {item.documents.length ? (
        showDocumentRows ? (
          <div id={contentId} className="space-y-2">
            {item.documents.map((document) => {
              const verified = isDocumentVerified(document, verifications);
              const rejected = document.verification_status === "rejected" && !isLegacyAdditionalUpload(document);
              const selected = selectedIds.has(document.id);
              return (
                <DocumentFileRow
                  key={document.id}
                  item={item}
                  claim={claim}
                  document={document}
                  verified={verified}
                  rejected={rejected}
                  selected={selected}
                  showAudioPlayer={showAudioPlayer}
                  trailingActions={compactSavedAudio ? verificationControls : undefined}
                  onToggle={() => setSelectedIds((previous) => { const next = new Set(previous); if (next.has(document.id)) next.delete(document.id); else next.add(document.id); return next; })}
                />
              );
            })}
          </div>
        ) : hasMultipleFiles ? (
          <div id={contentId}>
            <ClaimDocumentCollapsedStatus
              verifiedCount={verifiedFileCount}
              pendingCount={pendingFileCount}
              rejectedCount={rejectedFileCount}
              showLabels={item.key === "spot" || item.key === "insurance"}
            />
          </div>
        ) : null
      ) : null}
    </>
  );

  if (compactSavedAudio) return <div className="min-w-0 h-full" aria-label="Audio">{documentRows}{audioControls?.footer}</div>;

  return (
    <article
      onClick={handleCardClick}
      className={`${motionStyles.card} rounded-xl border bg-white ${hasNoFiles ? "px-2.5 py-2" : "p-2.5"} shadow-[0_6px_16px_rgba(7,29,73,0.028)] ${allVerified ? `border-green-200 ${motionStyles.verified}` : rejectedFileCount ? "border-red-200" : "border-[#E2EAF4]"} ${hasMultipleFiles ? "cursor-pointer" : ""} ${integratedAudio ? "min-w-0 h-full" : ""}`}
    >
      <div className={`flex items-center justify-between gap-2 ${integratedAudio ? "flex-wrap" : ""} ${showDocumentRows ? "mb-2" : ""}`}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <DocumentCategoryIcon category={item.key} directArtwork={operationsArtwork || integratedAudio} />
          {hasMultipleFiles ? (
            <>
            {!operationsArtwork && !integratedAudio ? <span className="shrink-0 rounded-md bg-[#EAF2FF] px-1.5 py-0.5 text-[10px] font-bold text-[#174EA6]">{item.documents.length} {hasSingleFile ? "file" : "files"}</span> : null}
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); toggleExpanded(); }}
              aria-expanded={isExpanded}
              aria-controls={contentId}
              aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.title}`}
              className="min-w-0 truncate rounded-lg text-left text-[13px] font-semibold leading-tight text-[#071D49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/30"
            >{item.title}{!operationsArtwork && !integratedAudio ? (isExpanded ? " −" : " +") : null}</button>
            {operationsArtwork || integratedAudio ? <span className="shrink-0 rounded-md bg-[#EAF2FF] px-1.5 py-0.5 text-[10px] font-bold text-[#174EA6]">{item.documents.length} {hasSingleFile ? "file" : "files"}</span> : null}
            </>
          ) : (
            <h2 className="truncate text-[13px] font-semibold leading-tight text-[#071D49]">{item.title}</h2>
          )}

        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {!hideUpload ? <ReplaceDocumentButton claimId={claim.id} customerId={claim.customer_id} documentType={item.documentType} label={item.title} actionLabel="Upload" iconOnly /> : null}
          {rejectedFileCount > 0 ? <span className="rounded-full border border-red-200 bg-red-50 px-1.5 py-0.5 text-[9px] font-semibold text-red-700" title={`${rejectedFileCount} invalid file(s) awaiting re-upload`}>Re-upload Requested</span> : null}
          {verificationControls}
        </div>
      </div>

      {documentRows}
      {integratedAudio ? audioControls?.footer : null}
    </article>
  );
}

function DocumentFileRow({ item, claim, document, verified, rejected, selected, onToggle, showAudioPlayer = false, trailingActions }: { item: BulkDocumentGroupItem; claim: ClaimContext; document: DocumentRow; verified: boolean; rejected: boolean; selected: boolean; onToggle: () => void; showAudioPlayer?:boolean; trailingActions?: ReactNode }) {
  const router = useRouter();
  const [reasonOpen, setReasonOpen] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const confirmDelete = async () => {
    setDeletePending(true);
    try {
      const result = await deleteVerifiedSpotSurveyDocument(claim.id, document.id);
      if (!result.ok) { setDeleteOpen(false); setDeleteError(result.message ?? 'Document could not be deleted.'); }
      else { setDeleteOpen(false); router.refresh(); }
    } catch { setDeleteOpen(false); setDeleteError('Document could not be deleted.'); }
    finally { setDeletePending(false); }
  };
  const normalizedDocumentType = document.document_type?.toLowerCase() ?? "";
  const legacyAdditionalUpload = isLegacyAdditionalUpload(document);
  const documentStatus = legacyAdditionalUpload || normalizedDocumentType.includes("intimation attachment") ? "pending" : document.verification_status ?? "pending";
  const selectable = !verified && !rejected;

  return (
    <div className={`min-w-0 rounded-lg border px-3 py-2 transition ${rejected ? "border-red-200 bg-red-50/70" : verified ? "border-green-200 bg-green-50/75" : "border-[#E2EAF4] bg-white/80"}`}>
      <div className="flex min-w-0 items-center gap-2">
      {selectable ? (
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={selected}
          aria-label={`${selected ? "Deselect" : "Select"} ${document.file_name} for verification`}
          title={selected ? "Click to deselect" : "Click to select for verification"}
          className="grid h-8 w-8 place-items-center rounded-md bg-transparent transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174EA6]/30"
        >
          <DocumentVerificationIcon verified={verified} selected={selected} />
        </button>
      ) : (
        <div className="grid h-8 w-8 place-items-center">{rejected ? <ShieldX aria-hidden="true" className="h-5 w-5 text-red-600" /> : <DocumentVerificationIcon verified={verified} />}</div>
      )}
      <div className={`flex min-w-0 flex-1 items-center gap-2 ${trailingActions ? "flex-wrap" : ""}`}>
        {document.signedUrl ? <Link href={document.signedUrl} target="_blank" className="block min-w-0 flex-1 truncate text-[11px] font-semibold text-[#071D49] hover:text-[#174EA6]" title={document.file_name}>{document.file_name}</Link> : <span className="block min-w-0 flex-1 truncate text-[11px] font-semibold text-[#071D49]" title={document.file_name}>{document.file_name}</span>}
        <span className="sr-only">{verified ? "Verified" : statusLabel(documentStatus)} — {item.documentType}</span>
        <div className={`flex shrink-0 items-center justify-end gap-1 ${trailingActions ? "ml-auto max-w-full flex-wrap" : "sm:gap-2"}`}>
          <button type="button" disabled={deletePending} aria-label="Delete document" title="Delete document" className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-50" onClick={() => setDeleteOpen(true)}>
            <Trash2 aria-hidden="true" size={16} strokeWidth={2} />
          </button>
          <RequestCustomerDocumentReuploadButton claimId={claim.id} documentId={document.id} fileName={document.file_name} />
          <ReplaceDocumentButton claimId={claim.id} customerId={claim.customer_id} documentId={document.id} documentType={item.documentType} label={item.title} actionLabel="Replace" iconOnly />
          {trailingActions}
          {isReuploadRejected(document) ? <button type="button" aria-label={reasonOpen ? "Hide rejection reason" : "View rejection reason"} title={reasonOpen ? "Hide reason" : "View reason"} aria-expanded={reasonOpen} aria-controls={`rejection-reason-${document.id}`} onClick={(event)=>{event.stopPropagation();setReasonOpen(previous=>!previous);}} className="grid h-8 w-7 shrink-0 place-items-center rounded-md text-red-700 hover:bg-red-100 focus-visible:outline focus-visible:outline-2"><ChevronDown aria-hidden="true" size={16} className={reasonOpen ? "rotate-180" : ""}/></button> : null}

        </div>
      </div>
      </div>
      {showAudioPlayer && document.signedUrl ? <div className="operations-audio-motion" data-audio-playing={audioPlaying ? "true" : undefined}><span className="operations-audio-wave" aria-hidden="true"><i/><i/><i/><i/></span><audio controls preload="metadata" src={document.signedUrl} onPlaying={() => setAudioPlaying(true)} onPause={() => setAudioPlaying(false)} onEnded={() => setAudioPlaying(false)} onWaiting={() => setAudioPlaying(false)} onError={() => setAudioPlaying(false)} aria-label={document.file_name} className="mt-2 h-9 w-full max-w-full" onLoadedMetadata={event => { const audio = event.currentTarget; if (audio.duration === Infinity && audio.paused) { const restore = () => { if (!Number.isFinite(audio.duration)) return; audio.removeEventListener("durationchange", restore); if (audio.paused) audio.currentTime = 0; }; audio.addEventListener("durationchange", restore); try { audio.currentTime = Number.MAX_SAFE_INTEGER; } catch { audio.removeEventListener("durationchange", restore); } } }} /></div> : null}
      {isReuploadRejected(document) && reasonOpen ? <div id={`rejection-reason-${document.id}`} className="mt-1.5 whitespace-pre-wrap break-words border-t border-red-200 pt-1.5 text-[11px] leading-relaxed text-red-700">{document.rejection_reason || "Please upload a valid replacement."}</div> : null}
      {deleteOpen ? <ClaimDocumentDeleteConfirmation filename={document.file_name} pending={deletePending} onCancel={() => setDeleteOpen(false)} onConfirm={() => void confirmDelete()} /> : null}
      <ClaimStageErrorDialog message={deleteError} onClose={() => setDeleteError(null)} />
    </div>
  );
}

const categoryArtwork: Record<string, string> = {
  spot: "/assets/customer-claim/document-icons/glossy_pink_camera_document_icon.png",
  rc: "/assets/customer-claim/document-icons/glossy_green_vehicle_document_icon.png",
  insurance: "/assets/customer-claim/document-icons/glossy_blue_secure_policy_document_icon.png",
  dl: "/assets/customer-claim/document-icons/glossy_purple_id_card_icon.png",
  gr: "/assets/customer-claim/document-icons/glossy_orange_delivery_document_icon.png",
  video: "/assets/customer-claim/document-icons/glossy_red_video_document_icon.png",
};
function DocumentCategoryIcon({ category, directArtwork = false }: { category: string; directArtwork?: boolean }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = categoryArtwork[category];
  return category === "video"
    ? <span aria-hidden="true" className={`grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#F21E38] text-white ${motionStyles.videoIcon}`}><Video className="h-4 w-4 fill-current" /></span>
    : image && !(directArtwork && failedImage === image)
    ? <Image src={image} alt="" aria-hidden="true" width={25} height={25} unoptimized={directArtwork} onError={directArtwork ? () => setFailedImage(image) : undefined} className="h-[25px] w-[25px] shrink-0 object-contain" />
    : image && directArtwork
    ? <Shield aria-hidden="true" className="h-[25px] w-[25px] shrink-0 text-[#2563EB]" />
    : <Mic aria-hidden="true" className="h-5 w-5 shrink-0 text-[#2563EB]" strokeWidth={2.1} />;
}

function DocumentVerificationIcon({ verified, selected = false }: { verified: boolean; selected?: boolean }) {
  const Icon = verified || selected ? ShieldCheck : Shield;
  return <Icon aria-hidden="true" className={`h-5 w-5 shrink-0 ${verified ? "operations-verified-shield text-green-600" : "text-[#2563EB]"}`} strokeWidth={2.2} />;
}

function StatusBadge({ tone, label }: { tone: "green" | "amber" | "slate"; label: string }) {
  const className = tone === "green" ? "border-green-200 bg-green-100 text-green-700" : tone === "amber" ? "border-amber-200 bg-amber-100 text-amber-700" : "border-slate-200 bg-slate-100 text-slate-600";
  return <span className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${className}`}>{label}</span>;
}

function latestVerificationForDocument(document: DocumentRow, verifications: VerificationRow[]) {
  return verifications.find((verification) => verification.document_id === document.id);
}

function isDocumentVerified(document: DocumentRow, verifications: VerificationRow[]) {
  const verification = latestVerificationForDocument(document, verifications);
  return document.verification_status !== "rejected" && (document.verification_status === "verified" || Boolean(verification?.is_valid));
}

function isLegacyAdditionalUpload(document: DocumentRow) {
  return document.verification_status === "rejected"
    && document.rejection_reason?.trim().toLowerCase() === "replaced by newer upload";
}

function fallbackVerification(claim: ClaimContext, item: BulkDocumentGroupItem, document: DocumentRow): VerificationRow {
  return {
    id: `fallback-${document.id}`,
    claim_id: claim.id,
    document_id: document.id,
    document_type: document.document_type || item.documentType,
    verification_type: item.key === "rc" ? "rc" : item.key === "insurance" ? "insurance" : "document",
    incident_date: claim.accident_at ?? null,
    is_valid: true,
    invalid_reason: null,
    details: {
      document_type: document.document_type || item.documentType,
      document_id: document.id,
      file_name: document.file_name,
      verified: true,
      note: "This document is verified, but detailed fields were not found in verification history."
    },
    created_at: document.created_at ?? new Date().toISOString()
  };
}

function statusLabel(status: DocumentRow["verification_status"]) {
  if (status === "verified") return "Verified";
  if (status === "rejected") return "Rejected";
  return "Pending";
}
