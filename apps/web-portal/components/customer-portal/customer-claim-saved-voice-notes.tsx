"use client";

import { useState } from "react";
import type { CustomerClaimFile } from "./customer-claim-compact-document";
import { CustomerSpotAttachmentDelete } from "./customer-spot-attachment-delete";

export function CustomerClaimSavedVoiceNotes({ documents, accountId, claimId, allowDelete, onDeleted, compact = false }: {
  documents: CustomerClaimFile[]; accountId: string; claimId: string; allowDelete: boolean; compact?: boolean; onDeleted?:(id:string)=>void;
}) {
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const audioDocs = documents.filter(file =>
    ["incidentvoicenote","audio","voicenote","incidentaudio","accidentaudio"].includes(
      file.document_type.toLowerCase().replace(/[^a-z0-9]/g,"")
    ) && !deletedIds.includes(file.id));
  if (!audioDocs.length) return null;
  return <div className={compact ? "min-w-0 flex-[1_1_240px] space-y-1" : "mt-3 space-y-2"} aria-label="Uploaded voice notes">
    {audioDocs.map(file => <div key={file.id} className={`flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-[#D8E4F0] bg-[#F8FAFC] ${compact ? "px-2 py-1" : "px-3 py-2"}`}>
      <div className="min-w-0 flex-1">
        <p className="mb-1 truncate text-[11px] font-semibold text-[#18345C]" title={file.file_name || "Voice note"}>
          {file.file_name || "Voice note"}
        </p>
        <audio controls preload="metadata" className="h-9 w-full max-w-[360px]" onLoadedMetadata={event => { const audio = event.currentTarget; if (audio.duration === Infinity && audio.paused) { const restore = () => { if (!Number.isFinite(audio.duration)) return; audio.removeEventListener("durationchange", restore); if (audio.paused) audio.currentTime = 0; }; audio.addEventListener("durationchange", restore); try { audio.currentTime = Number.MAX_SAFE_INTEGER; } catch { audio.removeEventListener("durationchange", restore); } } }}
          aria-label={file.file_name || "Uploaded voice note"}
          src={`/customer/claim-documents/${encodeURIComponent(file.id)}/open?account=${encodeURIComponent(accountId)}&claim=${encodeURIComponent(claimId)}`}/>
      </div>
      {allowDelete && file.verification_status === "pending" ?
        <CustomerSpotAttachmentDelete accountId={accountId} claimId={claimId}
          documentId={file.id} fileName={file.file_name || "Voice note"}
          onDeleted={id => {setDeletedIds(prev => [...prev,id]);onDeleted?.(id);}}/> : null}
    </div>)}
  </div>;
}
