"use client";
import { ClaimDriverInjurySummary, CompletedCustomerDriverInjurySummary } from "@/components/claim-driver-injury-strip";
import Link from "next/link";
import type { ReactNode } from "react";
import type { DriverInjury } from "@/lib/customer-spot-driver-injury";
import { CalendarDays, Check, Clock, Pencil } from "lucide-react";
import { INTERNAL_JOURNEY_STAGES } from "@insureit/claim-journey";
import { CUSTOMER_EXTERNAL_STAGE_FIELDS } from "@/lib/customer-claim-stage-fields";
import { CustomerClaimEvidenceWorkspace } from "./customer-claim-evidence-workspace";
import { CustomerClaimVoiceRecorder } from "./customer-claim-voice-recorder";
import { ExternalClaimBillUpload } from "@/components/claims/external-claim-bill-upload";
import { CustomerClaimDocumentGroups } from "./customer-claim-document-groups";
import type { CustomerClaimDocument, CustomerClaimMilestone } from "@/lib/customer-web-phase2-data";

type SpotFields = {
  accidentAt?: string | null;
  spotAt?: string | null;
  driverName?: string | null;
  driverNumber?: string | null;
  location?: string | null;
  injury?: DriverInjury | null;
};
const present = (value: unknown) => value !== null && value !== undefined && value !== "" && !(typeof value === "string" && !value.trim());
const display = (value: unknown) => {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "yes") return "Yes";
    if (normalized === "false" || normalized === "no") return "No";
  }
  return String(value);
};
const datetime = (value: unknown) => {
  if (!present(value)) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  }).format(date);
};
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
const spotTypes = new Set(["accidentphoto","spotphoto","accidentphotos","rccopy","insurancecopy","driverlicence","grloadbill","accidentvideo","otherdocument","incidentvoicenote","audio","voicenote","incidentaudio"]);

export function CustomerInternalCompletedJourney({
  claimId, accountId, completedCount, milestones, documents, spot, reuploadDocumentType, reuploadRequestId, reuploadStage, selectedKey, externalEditAvailable = false, externalStageForm, externalStageFooter,
}: {
  claimId: string;
  accountId: string;
  completedCount: number;
  selectedKey?: string;
  externalEditAvailable?: boolean;
  externalStageForm?: ReactNode;
  externalStageFooter?: ReactNode;
  milestones: CustomerClaimMilestone[];
  documents: CustomerClaimDocument[];
  spot: SpotFields;
  reuploadDocumentType?: string | null;
  reuploadRequestId?: string | null;
  reuploadStage?: "spot_intimation" | "claim_intimation" | "billing" | null;
}) {
  const completedStages = Math.max(0, Math.min(completedCount, INTERNAL_JOURNEY_STAGES.length));
  const spotDocuments = documents.filter(doc => spotTypes.has(normalize(doc.document_type)));
  const stageTwoLocked = completedStages >= 2 || milestones.some(item => item.milestone_key === "claim_intimation" && (item.milestone_status === "completed" || item.milestone_status === "not_applicable"));
  const allNineCompleted = completedStages === INTERNAL_JOURNEY_STAGES.length;
  const selectedStage = INTERNAL_JOURNEY_STAGES.find(stage => stage.key === selectedKey) ?? INTERNAL_JOURNEY_STAGES[0];
  return <div className={allNineCompleted ? "customer-completed-claim-body grid min-w-0 gap-3 lg:grid-cols-[minmax(210px,250px)_minmax(0,1fr)]" : "min-w-0"}>
    {allNineCompleted ? <nav aria-label="Completed claim stages" className="customer-completed-claim-nav min-w-0 rounded-xl border border-[#DCE5F1] bg-white p-3">
      <h2 className="mb-2 text-[14px] font-bold text-[#132D54]">Claim Stages</h2>
      <ol className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
        {INTERNAL_JOURNEY_STAGES.map(stage => <li key={stage.key} className="min-w-0">
          <Link prefetch={false} href={{ pathname: `/customer/claims/${encodeURIComponent(claimId)}/stage/${stage.key}`, query: { account: accountId } }} aria-current={selectedStage.key === stage.key ? "page" : undefined} className={`flex min-h-9 items-center gap-2 rounded-md border px-2 py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#155BAA] ${selectedStage.key === stage.key ? "border-[#BDD2F2] bg-[#E8F0FF]" : "border-transparent bg-[#F5F7FA] hover:bg-[#EDF2FA]"}`}>
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#188460] text-white"><Check className="h-3.5 w-3.5" aria-hidden="true"/></span>
            <span className="min-w-0"><span className="block text-[12px] font-semibold text-[#132D54]">{stage.label}</span><span className="block text-[10px] leading-tight text-[#188460]">Completed</span></span>
          </Link>
        </li>)}
      </ol>
    </nav> : null}
    <section className={`min-w-0 overflow-hidden rounded-2xl border border-[#DCE5F1] bg-white ${allNineCompleted ? "customer-completed-claim-panel" : ""}`}>
    {INTERNAL_JOURNEY_STAGES.slice(0,completedStages).filter(stage => !allNineCompleted || stage.key === selectedStage.key).map((stage) => {
      const milestone = milestones.find(item => item.milestone_key === stage.key);
      const details = milestone?.details ?? {};
      const entries = stage.key === "spot_intimation" ? [
        ["Accident Date & Time", datetime(spot.accidentAt)],
        ["Spot Intimation Date & Time", datetime(spot.spotAt ?? details.spot_intimation_at)],
        ["Driver Name", spot.driverName ?? details.driver_name],
        ["Driver Number", spot.driverNumber ?? details.driver_phone],
        ["Location", spot.location ?? details.location],
      ] : (CUSTOMER_EXTERNAL_STAGE_FIELDS[stage.key] ?? []).map(field => [field.label, details[field.key]]);
      const fields: Array<[string,unknown]> = entries as Array<[string,unknown]>;
      // Spot Intimation and Claim Intimation each have five canonical display fields.
      // Do not append legacy milestone extras that duplicate accident details or
      // expose raw timestamps. All saved milestone data remains unchanged.
      const extra = stage.key === "spot_intimation" || stage.key === "claim_intimation" ? [] : Object.entries(details)
        .filter(([key,value]) => !["customer_visible_remarks","remarks","remark","stage_remarks","driver_injury_remarks"].includes(key) && present(value) && !((CUSTOMER_EXTERNAL_STAGE_FIELDS[stage.key] ?? []).some(field => field.key === key)) && ["string","number","boolean"].includes(typeof value))
        .map(([key,value]):[string,unknown] => [key.replace(/_/g," "),value]);
      return <section key={stage.key} className={`border-b border-[#E5EBF4] last:border-b-0 ${allNineCompleted ? "customer-completed-claim-stage" : ""}`}>
        <div className="flex items-center gap-3 px-4 py-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#188460] text-white"><Check className="h-4 w-4"/></span>
          <span className="min-w-0 flex-1 text-[14px] font-bold text-[#132D54]">{stage.label}</span>
          {allNineCompleted ? <span className="inline-flex items-center gap-1 rounded-full bg-[#E4F7EC] px-2 py-1 text-[11px] font-semibold text-[#188460]"><Check className="h-3 w-3" aria-hidden="true"/>Stage {INTERNAL_JOURNEY_STAGES.findIndex(item => item.key === stage.key) + 1} of {INTERNAL_JOURNEY_STAGES.length} · Completed</span> : null}
          {milestone?.completed_at ? <span className="hidden text-[11px] text-[#536782] sm:inline">{new Date(milestone.completed_at).toLocaleDateString("en-GB",{timeZone:"Asia/Kolkata",day:"2-digit",month:"short",year:"numeric"})}</span> : null}
          {allNineCompleted && externalEditAvailable && !externalStageForm ? <Link href={{ pathname: `/customer/claims/${encodeURIComponent(claimId)}/stage/${stage.key}`, query: { account: accountId, mode: "edit" } }} aria-label={`Edit ${stage.label}`} title={`Edit ${stage.label}`} className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#17365D] hover:bg-[#E8F0FF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#155BAA]"><Pencil className="h-3.5 w-3.5" aria-hidden="true"/></Link> : null}
          {stage.key === "spot_intimation" && !stageTwoLocked ? <Link href={`/customer/spot-intimation?account=${encodeURIComponent(accountId)}&id=${encodeURIComponent(claimId)}&mode=edit`} aria-label="Edit Spot Intimation" title="Edit Spot Intimation" className="ml-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-transparent text-[#17365D] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#155BAA]"><Pencil className="h-4 w-4" aria-hidden="true" /></Link> : null}
        </div>
        <div className={`space-y-3 border-t border-[#E5EBF4] px-4 py-3 ${allNineCompleted ? "customer-completed-claim-details" : ""}`}>
          {externalStageForm ? externalStageForm : allNineCompleted && stage.key === "spot_intimation" ? <section aria-label="Accident & Spot Intimation Details" className="min-w-0 rounded-xl border border-[#DCE5F1] bg-white">
            <h3 className="border-b border-[#DCE5F1] px-3 py-2 text-[14px] font-semibold text-[#132D54]">Accident &amp; Spot Intimation Details</h3>
            <div className="space-y-2 p-3">
              <div className="grid min-w-0 gap-2 sm:grid-cols-2 min-[1440px]:grid-cols-[minmax(185px,1.3fr)_minmax(185px,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
                {fields.map(([label,value],index) => <div key={label} className="min-w-0">
                  <p className="mb-1 whitespace-nowrap text-[9px] font-semibold uppercase leading-4 text-[#174EA6]">{label}</p>
                  {index < 2 ? <CompletedSpotDateTime value={index === 0 ? spot.accidentAt : spot.spotAt ?? details.spot_intimation_at} /> : <div className="flex min-h-[34px] items-center break-words rounded border border-[#CEDBEC] bg-white px-2 py-1 text-[12px] font-medium text-[#18345C]">{present(value) ? display(value) : "Not provided"}</div>}
                </div>)}
              </div>
              {spot.injury ? <CompletedCustomerDriverInjurySummary injury={spot.injury} /> : null}
            </div>
          </section> : <>
          {stage.key === "spot_intimation" && spot.injury ? <ClaimDriverInjurySummary injury={spot.injury} /> : null}
          {fields.length || extra.length ? <div className="min-w-0">
            <div className={!allNineCompleted && stage.key === "work_approval" ? "min-w-0 overflow-x-auto" : "min-w-0"}>
            <div className={`grid gap-3 ${allNineCompleted ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-5" : stage.key === "work_approval" ? "grid-flow-col auto-cols-[minmax(170px,1fr)] min-w-[900px]" : stage.key === "spot_status" ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"}`}>
              {[...fields,...extra].map(([label,value]) => <div key={label} className={`min-w-0 ${allNineCompleted ? "completed-claim-reference-field" : ""}`}>
                <p className="mb-1 text-[10px] font-semibold uppercase text-[#5673B0]">{label}</p>
                <div className={allNineCompleted ? "min-w-0 break-words text-[13px] font-bold text-[#18345C]" : "flex min-h-9 items-center rounded-md border border-[#D9E3F0] bg-[#F4F6FA] px-3 py-2 text-[12px] font-medium text-[#18345C] break-words"}>{present(value) ? (allNineCompleted && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("/") : allNineCompleted && /\bamount\b/i.test(label) && (typeof value === "number" || typeof value === "string") && Number.isFinite(Number(value)) ? new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(value)) : display(value)) : "Not provided"}</div>
              </div>)}
            </div>
            </div>
          </div> : <p className="rounded-lg bg-[#F6F9FD] px-3 py-3 text-[12px] text-[#64748B]">No details recorded for this stage yet.</p>}
          </>}
          {stage.key === "spot_intimation" && true ? <><CustomerClaimEvidenceWorkspace documents={spotDocuments} claimId={claimId} accountId={accountId} stage="spot_intimation" allowUpload={false} compactPairedLayout={allNineCompleted} reuploadDocumentType={reuploadStage === "spot_intimation" ? reuploadDocumentType : null} reuploadRequestId={reuploadStage === "spot_intimation" ? reuploadRequestId : null} voiceNote={<CustomerClaimVoiceRecorder documents={spotDocuments} claimId={claimId} accountId={accountId} allowUpload={false} pairedLayout compactPairedLayout={allNineCompleted}/>}/></> : null}
          {stage.key === "billing" && externalEditAvailable && !externalStageForm && documents.some(doc => doc.document_type === "Final Workshop Bill") ? <ExternalClaimBillUpload mode="customer" claimId={claimId} accountId={accountId} readonly documents={documents.filter(doc => doc.document_type === "Final Workshop Bill")} compact /> : null}
          {stage.key === "claim_intimation" ? <CustomerClaimDocumentGroups documents={documents} claimId={claimId} accountId={accountId} stage="claim_intimation" allowUpload={false} reuploadDocumentType={reuploadStage === "claim_intimation" ? reuploadDocumentType : null} reuploadRequestId={reuploadStage === "claim_intimation" ? reuploadRequestId : null} /> : null}
          {externalStageFooter}
        </div>
      </section>;
    })}
    </section>
  </div>;
}

/** Read-only split display: format the original saved timestamp in IST, never reparse the display string. */
function CompletedSpotDateTime({ value }: { value: unknown }) {
  const date = present(value) ? new Date(String(value)) : null;
  const valid = date !== null && !Number.isNaN(date.getTime());
  const dateText = valid ? new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kolkata", day:"2-digit", month:"2-digit", year:"numeric" }).format(date) : "—";
  const timeText = valid ? new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kolkata", hour:"2-digit", minute:"2-digit", hourCycle:"h23" }).format(date) : "—";
  return <div className="grid h-[34px] min-w-0 grid-cols-[1.3fr_1fr] overflow-hidden rounded border border-[#CEDBEC] bg-white text-[11px] font-medium tabular-nums text-[#18345C]">
    <span className="flex min-w-0 items-center justify-between gap-1 whitespace-nowrap px-1.5" aria-label={`Date: ${dateText}`}>{dateText}<CalendarDays aria-hidden="true" className="h-3 w-3 shrink-0 text-[#536782]"/></span>
    <span className="flex min-w-0 items-center justify-between gap-1 whitespace-nowrap border-l border-[#CEDBEC] px-1.5" aria-label={`Time: ${timeText}`}>{timeText}<Clock aria-hidden="true" className="h-3 w-3 shrink-0 text-[#536782]"/></span>
  </div>;
}
