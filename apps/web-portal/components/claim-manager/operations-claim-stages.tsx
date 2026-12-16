"use client";
import { ClaimDriverInjuryArtwork } from "@/components/claim-driver-injury-strip";
import {surveyorContactError,SURVEYOR_PHONE_PATTERN,SURVEYOR_EMAIL_PATTERN} from "@/lib/surveyor-contact-validation";

import { cloneElement, isValidElement, type ReactNode } from "react";
import { Pencil, Save } from "lucide-react";
import { ClaimStageActivityRemarks } from "@/components/claim-stage-activity-remarks";
import "./operations-claim-stages-motion.css";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { advanceInternalSpotIntimationWithFeedback, saveInternalSpotIntimationDetailsWithFeedback, saveOperationsSpotRemarks } from "@/app/claims/internal-spot-intimation-actions";
import { completeClaimJourneyStageWithFeedback, editSharedClaimStageRemark } from "@/app/claims/stage-actions";
import { ClaimStageErrorDialog } from "@/components/claim-manager/claim-stage-error-dialog";
import { OperationsClaimStageOneAttachments } from "@/components/claim-manager/operations-claim-stage-one-attachments";

import { ExternalClaimBillUpload, type WorkshopBillDocument } from "@/components/claims/external-claim-bill-upload";
import { FormSubmitButton } from "@/components/form-submit-button";
import { managerTransitions, type ClaimStatus } from "@/lib/claim-workflow";
import type { InternalSpotIntimationDetails } from "@/lib/internal-spot-intimation";


// Compare actual editable values, not action metadata or upload controls.
function claimFormSignature(form: HTMLFormElement) {
  const entries: [string, string][] = [];
  for (const element of Array.from(form.elements)) {
    if (!(element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) || !element.name) continue;
    if (element instanceof HTMLInputElement && ["hidden", "file", "submit", "button"].includes(element.type)) continue;
    if (element instanceof HTMLInputElement && ["radio", "checkbox"].includes(element.type) && !element.checked) continue;
    entries.push([element.name, element.value]);
  }
  return JSON.stringify(entries.sort(([a], [b]) => a.localeCompare(b)));
}

type StageDetail = { stage?: string | null; details: Record<string, unknown> | null; created_at: string };
type StageField = { name: string; label: string; type?: string };
type StageFields = Record<string, StageField[]>;
type CustomerMilestoneVisual = { key: string; status: string };

type Props = {
  claimId: string;
  currentStatus: ClaimStatus;
  insurerClaimNo?: string | null;
  details: StageDetail[];
  spotContent: ReactNode;
  inlineStageOneAttachments?: boolean;
  completedLayout?: boolean;
  completedInternalInjury?: boolean;
  completedPolicySource?: string;
  activityContent?: ReactNode;
  claimIntimationContent: ReactNode;
  billDocuments?: WorkshopBillDocument[];
  initialStageKey?: string;
  accidentAt?: string | null;
  spotIntimationAt?: string | null;
  spotDetails?: InternalSpotIntimationDetails | null;
  externalCustomerMilestones?: CustomerMilestoneVisual[];
  unrestrictedStageEditing?: boolean;
  partnerReadOnlyJourney?: boolean;
  partnerManagedJourney?: boolean;
  partnerInternalStageOne?: boolean;
};

const stages = [
  { key: "spot_intimation", label: "Spot Intimation", statuses: ["Draft", "Accident Reported", "Initial Documents Pending", "Documents Pending"] },
  { key: "spot_status", label: "Spot Status", statuses: ["Initial Documents Submitted", "Initial Documents Verification Pending", "Documents Submitted", "Initial Documents Verified", "Claim Intimated", "Surveyor Appointed"] },
  { key: "claim_intimation", label: "Claim Intimation", statuses: ["Vehicle Inspected", "Spot Survey Completed", "Final Documents Awaited", "Final Documents Verification Pending", "Final Documents Submitted", "Final Documents Verified", "Claim Intimation", "Final Surveyor Details", "Survey Status"] },
  { key: "work_approval", label: "Work Approval", statuses: ["Survey Done", "Estimate Submitted", "Approval Pending", "Work Approval Status"] },
  { key: "repair_ri", label: "Repair & RI", statuses: ["Work Approval Received", "Under Repair", "Repair Started", "Repair Done", "Repair Completed", "RA Intimation"] },
  { key: "billing", label: "Billing", statuses: ["RA Intimation Done"] },
  { key: "delivery_order", label: "Delivery Order", statuses: ["Final Bill Submitted", "DO Status"] },
  { key: "vehicle_delivery", label: "Vehicle Delivery", statuses: ["DO Submitted"] },
  { key: "payment_encashment", label: "Payment Encashment", statuses: ["Payment Stage", "Claim Completion In Progress", "Settlement Under Process", "Claim Complete", "Settled", "Closed"] },
] as const;

type StageKey = (typeof stages)[number]["key"];
type ActionState = { ok: boolean; message: string; advanced: boolean; nextStageKey: StageKey | null; completedFinalStage?: boolean };

const stageCompletionTargets: Partial<Record<StageKey, ClaimStatus>> = {
  spot_status: "Final Documents Awaited",
  claim_intimation: "Survey Done",
  work_approval: "Work Approval Received",
  repair_ri: "RA Intimation Done",
  billing: "Final Bill Submitted",
  delivery_order: "DO Submitted",
  vehicle_delivery: "Payment Stage",
  payment_encashment: "Claim Complete",
};

const completedExternalMilestoneStatuses = new Set(["completed", "not_applicable"]);
const internalSpotStatusSurveyorFields = new Set(["surveyor_name", "surveyor_email", "surveyor_phone"]);

const fields: StageFields = {
  spot_intimation: [
    { name: "incident_at", label: "Accident date", type: "date" },
    { name: "incident_time", label: "Accident time", type: "time" },
    { name: "spot_intimation_at", label: "Spot Intimation date", type: "date" },
    { name: "spot_intimation_time", label: "Spot Intimation time", type: "time" },
    { name: "driver_name", label: "Driver name" },
    { name: "driver_phone", label: "Driver number", type: "tel" },
    { name: "location", label: "Location" },
  ],
  spot_status: [
    { name: "spot_survey_done_date", label: "Spot Survey Done Date *", type: "date" },
    { name: "surveyor_name", label: "Surveyor Name (Optional)" },
    { name: "surveyor_email", label: "Surveyor Email (Optional)", type: "email" },
    { name: "surveyor_phone", label: "Surveyor Number (Optional)", type: "tel" },
  ],
  claim_intimation: [
    { name: "insurer_claim_no", label: "Insurer claim number" },
    { name: "dealership_name", label: "Dealership / workshop" },
    { name: "dealership_location", label: "Workshop address" },
    { name: "contact_person_name", label: "Contact person" },
    { name: "contact_number", label: "Contact number" },
    { name: "estimate_amount", label: "Estimated loss", type: "number" },
  ],
  work_approval: [
    { name: "approval_received_date", label: "Approval Received Date", type: "date" },
    { name: "cashless", label: "Cashless Claim", type: "yesno" },
    { name: "surveyor_name", label: "Surveyor Name (Optional)" },
    { name: "surveyor_phone", label: "Surveyor Phone (Optional)", type: "tel" },
    { name: "surveyor_email", label: "Surveyor Email (Optional)", type: "email" },
  ],
  repair_ri: [
    { name: "repair_complete_date", label: "Repair Complete Date", type: "date" },
    { name: "ri_requested_date", label: "RI Requested Date (Optional)", type: "date" },
    { name: "ri_done_date", label: "RI Done Date", type: "date" },
  ],
  billing: [
    { name: "bill_date", label: "Bill Date", type: "date" },
    { name: "bill_amount", label: "Bill Amount", type: "number" },
  ],
  delivery_order: [
    { name: "assessment_received", label: "Assessment Received?", type: "yesno" },
    { name: "do_date", label: "DO Date", type: "date" },
    { name: "do_amount", label: "DO Amount", type: "number" },
  ],
  vehicle_delivery: [
    { name: "vehicle_received", label: "Vehicle Received?", type: "yesno" },
    { name: "vehicle_received_date", label: "Vehicle Received Date *", type: "date" },
  ],
  payment_encashment: [
    { name: "depreciation_slip_submitted", label: "Depreciation Slip Submitted?", type: "yesno" },
    { name: "satisfaction_voucher_submitted", label: "Satisfaction Voucher Submitted?", type: "yesno" },
    { name: "documents_submit_date", label: "Documents Submit Date", type: "date" },
    { name: "payment_received_date", label: "Payment Received Date", type: "date" },
    { name: "payment_received_amount", label: "Amount Received", type: "number" },
  ],
};

const requiredFields: Record<string, string[]> = {
  spot_intimation: ["incident_at", "incident_time", "spot_intimation_at", "spot_intimation_time", "driver_name", "driver_phone", "location"],
  spot_status: ["spot_survey_done_date"],
  claim_intimation: ["insurer_claim_no", "dealership_name", "dealership_location", "estimate_amount"],
  work_approval: ["approval_received_date", "cashless"],
  repair_ri: ["repair_complete_date", "ri_done_date"],
  billing: ["bill_date", "bill_amount"],
  delivery_order: ["assessment_received", "do_date", "do_amount"],
  vehicle_delivery: ["vehicle_received"],
  payment_encashment: ["depreciation_slip_submitted", "satisfaction_voucher_submitted", "payment_received_date", "payment_received_amount"],
};

const fieldAliases: Record<string, string[]> = {
  spot_survey_done_date: ["spot_survey_done_date", "inspection_date", "survey_date", "completed_at"],
  surveyor_name: ["surveyor_name", "name"],
  surveyor_email: ["surveyor_email", "email"],
  surveyor_phone: ["surveyor_phone", "surveyor_mobile", "surveyor_number", "mobile"],
  dealership_name: ["dealership_name", "garage_name"],
  dealership_location: ["dealership_location", "dealership_address", "garage_address"],
  contact_person_name: ["contact_person_name", "contact_person"],
  contact_number: ["contact_number", "contact_phone"],
  estimate_amount: ["estimate_amount", "estimated_loss"],
  approval_received_date: ["approval_received_date", "approved_at"],
  repair_started_date: ["repair_started_date", "repair_start_date"],
  repair_complete_date: ["repair_complete_date", "repair_completed_date"],
  ri_requested_date: ["ri_requested_date", "reinspection_requested_date", "re_inspection_requested_date"],
  ri_done_date: ["ri_done_date", "reinspection_done_date", "re_inspection_done_date"],
  ri_status: ["ri_status", "ri_required"],
  bill_date: ["bill_date", "final_bill_date"],
  bill_amount: ["bill_amount", "final_bill_amount"],
  assessment_received: ["assessment_received", "assessment_status"],
  do_date: ["do_date", "delivery_order_date"],
  do_amount: ["do_amount", "delivery_order_amount"],
  vehicle_received: ["vehicle_received", "delivery_status", "status"],
  vehicle_received_date: ["vehicle_received_date", "vehicle_delivery_date"],
  depreciation_slip_submitted: ["depreciation_slip_submitted", "depreciation_submitted"],
  satisfaction_voucher_submitted: ["satisfaction_voucher_submitted", "satisfaction_submitted", "satisfaction_status"],
  documents_submit_date: ["documents_submit_date", "document_submit_date", "documents_submitted_date"],
  payment_received_date: ["payment_received_date", "settlement_date"],
  payment_received_amount: ["payment_received_amount", "settlement_amount"],
};

function nextStageKeyFor(stageKey: string | null): StageKey | null {
  const index = stages.findIndex((stage) => stage.key === stageKey);
  return index >= 0 && index < stages.length - 1 ? stages[index + 1].key : null;
}

function nextStageLabelFor(stageKey: StageKey) {
  const nextKey = nextStageKeyFor(stageKey);
  return nextKey ? stages.find((stage) => stage.key === nextKey)?.label ?? "next stage" : "claim completion";
}

export function OperationsClaimStages({ claimId, currentStatus, insurerClaimNo, details, spotContent, activityContent, claimIntimationContent, billDocuments = [], initialStageKey, accidentAt, spotIntimationAt, spotDetails, externalCustomerMilestones, unrestrictedStageEditing = false, partnerReadOnlyJourney = false, partnerManagedJourney = false, partnerInternalStageOne = false, inlineStageOneAttachments = false, completedLayout = false, completedInternalInjury = false, completedPolicySource }: Props) {
  const router = useRouter();
  const [spotRemarkOverride, setSpotRemarkOverride] = useState<{ claimId:string; value:string } | null>(null);
  const savedSpotRemark = spotRemarkOverride?.claimId === claimId ? spotRemarkOverride.value : spotDetails?.driver_injury_remarks ?? "";
  const operationsSpotRemarks = !partnerReadOnlyJourney && !partnerInternalStageOne && !partnerManagedJourney;
  async function persistSpotRemark(value: string) {
    const result = await saveOperationsSpotRemarks(claimId, value);
    if (result.ok) {
      setSpotRemarkOverride({ claimId, value });
      try { const key = `insureit:spot-intimation-draft:${claimId}`; const raw = window.sessionStorage.getItem(key); if (raw) { const draft = JSON.parse(raw); draft.driver_injury_remarks = value; window.sessionStorage.setItem(key, JSON.stringify(draft)); } } catch { /* optional storage */ }
    }
    return result;
  }
  const active = stages.find((stage) => (stage.statuses as readonly string[]).includes(currentStatus));
  const activeIndex = active ? stages.findIndex((stage) => stage.key === active.key) : 0;
  const journeyComplete = completedLayout || ["Claim Complete", "Settled", "Closed"].includes(currentStatus);
  const hasExternalVisualProgress = externalCustomerMilestones !== undefined;
  const externalVisualCompletedKeys = new Set(
    (externalCustomerMilestones ?? [])
      .filter((milestone) => completedExternalMilestoneStatuses.has(milestone.status))
      .map((milestone) => milestone.key),
  );
  const [selectedKey, setSelectedKey] = useState(() => stages.some((stage) => stage.key === initialStageKey) ? initialStageKey! : completedLayout ? stages[0].key : active?.key ?? stages[0].key);
  const selected = stages.find((stage) => stage.key === selectedKey) ?? stages[0];
  const selectedStageSharedRemark = details.filter(row => row.details?.milestone_key === selected.key || (row.details?.milestone_key === "shared_stage_remark" && row.details?.remark_stage === selected.key)).map(row => row.details?.customer_visible_remarks).find((value): value is string => typeof value === "string" && Boolean(value.trim()));
  const selectedIndex = stages.findIndex((stage) => stage.key === selected.key);
  const externalSelectedCompleted = hasExternalVisualProgress && externalVisualCompletedKeys.has(selected.key);
  const selectedAvailable = unrestrictedStageEditing || journeyComplete || selectedIndex <= activeIndex || externalSelectedCompleted;
  const selectedIsCurrent = !journeyComplete && selected.key === active?.key;
  const selectedSaveOnly = !selectedIsCurrent;
  const selectedDetails = stageOwnedDetails(details, selected.key, selected.statuses);
  const detail = selectedDetails[0];
  const spotDetail = details.find((row) => row.details?.milestone_key === "spot_intimation" || typeof row.details?.incident_at === "string" || typeof row.details?.accident_at === "string" || typeof row.details?.spot_intimation_at === "string");
  const managerNext = managerTransitions[currentStatus];
  const stageTarget = stageCompletionTargets[selected.key];
  const nextStageLabel = nextStageLabelFor(selected.key);
  const spotCurrentEditable = Boolean(selected.key === "spot_intimation" && selectedIsCurrent && managerNext);
  const stageEditable = !partnerReadOnlyJourney && Boolean(selected.key !== "spot_intimation" && (selected.key !== "claim_intimation" || partnerManagedJourney) && selectedAvailable && stageTarget);
  const [spotSubmitting, setSpotSubmitting] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const stageFormRef = useRef<HTMLFormElement>(null);
  const baselineRef = useRef<string | null>(null);
  const [formDirty, setFormDirty] = useState(false);
  const [spotDirty, setSpotDirty] = useState(false);
  const [stageResetVersion, setStageResetVersion] = useState(0);
  const externalExplicitSave = unrestrictedStageEditing && !partnerReadOnlyJourney && !partnerManagedJourney && !partnerInternalStageOne;
  const trackChanges = !partnerReadOnlyJourney && !partnerManagedJourney && !partnerInternalStageOne;
  useEffect(() => {
    const form = stageFormRef.current;
    baselineRef.current = form ? claimFormSignature(form) : null;
    setFormDirty(false);
  }, [claimId, selected.key, stageResetVersion]);
  function updateFormDirty(form: HTMLFormElement) {
    setFormDirty(baselineRef.current !== null && claimFormSignature(form) !== baselineRef.current && (!externalExplicitSave || form.checkValidity()));
  }
  function cancelStage() {
    try { window.sessionStorage.removeItem(`insureit:spot-intimation-draft:${claimId}`); } catch { /* optional storage */ }
    setErrorNotice(null);
    if (externalExplicitSave) { setFormDirty(false); setSpotDirty(false); setStageResetVersion(value=>value+1); return; }
    router.push(partnerManagedJourney ? "/partner/claims" : "/claims");
  }

  function synchronizeSubmittedSpotRemark(formData: FormData) {
    if (!operationsSpotRemarks) return;
    const value = formData.get("driver_injury_remarks");
    setSpotRemarkOverride({ claimId, value: typeof value === "string" && formData.get("driver_injured") === "true" && formData.get("driver_deceased") === "true" ? value.trim() : "" });
  }
  const [state, formAction, stageSubmitting] = useActionState(
    async (_previous: ActionState, formData: FormData): Promise<ActionState> => {
      try {
        const milestoneKey = formData.get("milestone_key");
        if (typeof milestoneKey === "string" && milestoneKey && milestoneKey !== "spot_intimation") {
          const result = await completeClaimJourneyStageWithFeedback(claimId, formData);
          if (!result.ok) return { ok: false, message: result.message ?? "Unable to save this claim stage.", advanced: false, nextStageKey: null };
          const message = result.advanced ? "Claim stage updated." : "Stage details saved.";
          return {
            ok: true,
            message,
            advanced: result.advanced,
            // Move to the next visible tab after a successful save, including authorized save-only edits.
            // The server still controls workflow status and stage availability.
            nextStageKey: nextStageKeyFor(milestoneKey),
            completedFinalStage: milestoneKey === "payment_encashment" && result.advanced,
          };
        }
        const advanced = await advanceInternalSpotIntimationWithFeedback(claimId, formData);
        if (!advanced.ok) return { ok: false, message: advanced.message, advanced: false, nextStageKey: null };
        synchronizeSubmittedSpotRemark(formData);
        return { ok: true, message: "Claim stage updated.", advanced: true, nextStageKey: "spot_status" };
      } catch (error) {
        return { ok: false, message: error instanceof Error ? error.message : "Unable to update the claim stage.", advanced: false, nextStageKey: null };
      } finally {
        setSpotSubmitting(false);
      }
    },
    { ok: false, message: "", advanced: false, nextStageKey: null },
  );

  const [spotState, spotFormAction, spotActionPending] = useActionState(
    async (_previous: { ok: boolean; message: string }, formData: FormData) => {
      try {
        const saved = await saveInternalSpotIntimationDetailsWithFeedback(claimId, formData);
        if (!saved.ok) return { ok: false, message: saved.message };
        synchronizeSubmittedSpotRemark(formData);
        return { ok: true, message: "Spot Intimation details saved." };
      } catch (error) {
        const message = error instanceof Error && error.message && !error.message.includes("NEXT_REDIRECT")
          ? error.message
          : "Unable to Save — Please retry or contact support.";
        console.error("Operations Spot Intimation save failed", { claimId, message });
        return { ok: false, message };
      } finally {
        setSpotSubmitting(false);
      }
    },
    { ok: false, message: "" },
  );

  useEffect(() => {
    if (state.ok || !state.message) return;
    setErrorNotice(state.message);
  }, [state]);

  useEffect(() => {
    if (spotState.ok || !spotState.message) return;
    setErrorNotice(spotState.message);
  }, [spotState]);

  useEffect(() => {
    if (!state.ok) return;
    if (stageFormRef.current) baselineRef.current = claimFormSignature(stageFormRef.current);
    setFormDirty(false);
    setSpotDirty(false);
    // Navigate on confirmed success without showing a lingering success overlay.
    try { window.sessionStorage.removeItem(`insureit:spot-intimation-draft:${claimId}`); } catch { /* optional storage */ }
    if (state.completedFinalStage) {
      // Only a server-confirmed final-stage advancement returns to the Operations Claim Register.
      // Save-only edits and failed submissions remain on the claim journey.
      router.replace("/claims");
      return;
    }
    if (state.nextStageKey) {
      setSelectedKey(state.nextStageKey);
      // The stage URL is authoritative after a successful transition. Do not race it with router.refresh().
      router.replace(`${partnerManagedJourney ? "/partner" : ""}/claims/${claimId}?stage=${state.nextStageKey}`);
      return;
    }
    router.refresh();
  }, [claimId, router, state]);

  useEffect(() => {
    if (!initialStageKey || !stages.some((stage) => stage.key === initialStageKey)) return;
    setSelectedKey(initialStageKey);
  }, [initialStageKey]);

  useEffect(() => {
    if (!spotState.ok) return;
    setSpotDirty(false);
    try { window.sessionStorage.removeItem(`insureit:spot-intimation-draft:${claimId}`); } catch { /* optional storage */ }
    // Successful Save Details should open the next accessible step immediately.
    // This is navigation only: the server still owns stage advancement and verification.
    const nextKey = nextStageKeyFor("spot_intimation");
    const canOpenNext = unrestrictedStageEditing || journeyComplete || activeIndex >= 1 || (externalCustomerMilestones ?? []).some(milestone => milestone.key === "spot_status" && completedExternalMilestoneStatuses.has(milestone.status));
    if (nextKey && canOpenNext) {
      setSelectedKey(nextKey);
      router.replace(`/claims/${claimId}?stage=${nextKey}`);
      return;
    }
    router.refresh();
  }, [claimId, router, spotState, unrestrictedStageEditing, journeyComplete, activeIndex, hasExternalVisualProgress]);

  const stageActivity = <ClaimStageActivityRemarks key={selected.key} stage={selected.key} showSpotRemarks={operationsSpotRemarks} showOperationsRemarks={operationsSpotRemarks} activityPopup={operationsSpotRemarks} claimRemark={operationsSpotRemarks ? savedSpotRemark : undefined} activity={activityContent} remarks={selected.key === "spot_intimation" && operationsSpotRemarks ? savedSpotRemark : selectedStageSharedRemark || (operationsSpotRemarks ? savedSpotRemark : "")} onSave={selected.key === "spot_intimation" ? (operationsSpotRemarks && selectedAvailable && savedSpotRemark.trim() ? persistSpotRemark : undefined) : operationsSpotRemarks ? selectedAvailable && selectedStageSharedRemark ? (value)=>editSharedClaimStageRemark(claimId,selected.key,value) : selectedAvailable && savedSpotRemark.trim() ? persistSpotRemark : undefined : activityContent && !partnerReadOnlyJourney && selectedAvailable ? (value)=>editSharedClaimStageRemark(claimId,selected.key,value) : undefined} />;
  const stageOneActivityBeforeSave = operationsSpotRemarks && selected.key === "spot_intimation" && !inlineStageOneAttachments;
  const completedOperationsDetails = completedLayout && operationsSpotRemarks && stageEditable;
  const stageThreeActivityInDocuments = operationsSpotRemarks && selected.key === "claim_intimation" && isValidElement<{ activityAfterDocuments?: ReactNode }>(claimIntimationContent);

  return (
    <section className={`operations-claim-motion overflow-hidden rounded-2xl border border-[#DFE8F4] bg-white shadow-[0_8px_22px_rgba(7,29,73,0.035)] ${completedLayout ? "operations-completed-layout" : ""}`}>
      <div className={completedLayout ? "operations-completed-sidebar" : "contents"}>
        {completedLayout ? <h2 className="px-2 pb-2 text-[13px] font-bold text-[#17365D]">Claim Stages</h2> : null}
      <ol aria-label="Nine-stage claim journey" className="operations-claim-motion-nav grid grid-cols-9 gap-1.5 overflow-x-auto border-y border-[#D5E3F7] bg-[#EAF2FF] p-2">
        {stages.map((stage, index) => {
          const externalStageCompleted = hasExternalVisualProgress && externalVisualCompletedKeys.has(stage.key);
          const available = unrestrictedStageEditing || journeyComplete || index <= activeIndex || externalStageCompleted;
          const isCurrent = !journeyComplete && stage.key === active?.key;
          const isCompleted = journeyComplete || index < activeIndex || (externalStageCompleted && !isCurrent);
          const isSelected = stage.key === selected.key;
          const showSelectedMarker = isSelected;
          return (
            <li key={stage.key} className={`operations-claim-motion-step min-w-0 rounded-lg border border-[#BED2F0] bg-white ${isCurrent ? "operations-claim-motion-active" : isCompleted ? "operations-claim-motion-completed" : ""}`}>
              <button
                type="button"
                disabled={!available}
                aria-current={completedLayout ? isSelected ? "step" : undefined : isCurrent ? "step" : undefined}
                data-completed-selected={completedLayout && isSelected ? "true" : undefined}
                onClick={() => setSelectedKey(stage.key)}
                className={`operations-claim-motion-step-button flex min-h-[42px] w-full min-w-0 items-center justify-center rounded-md border-b px-1 py-1 text-center transition focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#174EA6] ${showSelectedMarker ? "border-b-[#071D49]" : "border-b-transparent"} ${isCurrent ? "bg-[#F7FAFF]" : available ? "bg-white hover:bg-[#FAFCFF]" : "cursor-not-allowed bg-white"}`}
              >
                <span className="flex min-w-0 items-center justify-center gap-1">
                  <span className={`operations-claim-motion-indicator grid h-5 w-5 shrink-0 place-items-center rounded-full ${isCompleted ? "bg-[#16A34A] text-white shadow-[0_2px_5px_rgba(22,163,74,0.22)]" : isCurrent ? "bg-[#155EEF] text-white shadow-[0_2px_6px_rgba(21,94,239,0.18)]" : "bg-[#EEF2F7] text-[#58708F]"}`}>
                    {isCompleted ? (
                      <svg viewBox="0 0 24 24" aria-hidden="true" className="operations-claim-motion-check h-3.5 w-3.5 fill-none stroke-current stroke-[2.4]"><path d="m6 12 4 4 8-9" /></svg>
                    ) : isCurrent || unrestrictedStageEditing ? <span className="text-[9px] font-semibold">{index + 1}</span> : (
                      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3 w-3 fill-none stroke-current stroke-[2]"><rect x="6.5" y="10.5" width="11" height="8" rx="1.5" /><path d="M9 10.5V8a3 3 0 0 1 6 0v2.5" /></svg>
                    )}
                  </span>
                  <span className={`block whitespace-nowrap text-[clamp(7px,0.62vw,10px)] font-bold leading-none ${isCurrent ? "text-[#155EEF]" : isCompleted ? "text-[#166534]" : "text-[#667A96]"}`}>{stage.label}{completedLayout ? <span className="block pt-1 text-[9px] font-medium text-[#166534]">Completed</span> : null}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      </div>
      <div className={completedLayout ? "operations-completed-content" : "contents"} data-operations-activity-flow={operationsSpotRemarks ? "true" : undefined} data-operations-stage-layout={completedLayout && operationsSpotRemarks ? selected.key : undefined}>
        {completedLayout ? <div className="flex items-center justify-between gap-2 border-b border-[#E2E8F0] px-3 py-2"><h2 className="flex items-center gap-2 text-[14px] font-bold text-[#17365D]"><span className="grid h-6 w-6 place-items-center rounded-full bg-[#16834F] text-white">✓</span>{selected.label} <span className="text-[11px] font-medium text-[#536782]">{selectedIndex + 1}/9</span></h2><span className="rounded-full bg-[#E5F6EC] px-2 py-1 text-[10px] font-semibold text-[#166534]">{completedPolicySource || "—"}</span></div> : null}
      <div key={externalExplicitSave ? `${selected.key}:${stageResetVersion}` : selected.key} data-claim-stage-panel={selected.key} className="operations-claim-motion-panel p-4">
        {selected.key === "spot_intimation" && (!partnerReadOnlyJourney || partnerInternalStageOne) && !partnerManagedJourney ? (
          <>
            <StageOneForm
              completedInternalInjury={completedLayout || completedInternalInjury}
              key={claimId}
              claimId={claimId}
              stage={selected}
              active={active ?? stages[0]}
              detail={spotDetail ?? detail}
              spotDetails={spotDetails}
               synchronizedRemarks={operationsSpotRemarks ? savedSpotRemark : undefined}
               onRemarksSave={operationsSpotRemarks ? persistSpotRemark : undefined}
              next={managerNext}
              accidentAt={accidentAt}
              spotIntimationAt={spotIntimationAt}
              formAction={spotCurrentEditable && !partnerInternalStageOne ? formAction : spotFormAction}
              standalone={!spotCurrentEditable || partnerInternalStageOne}
              independentRemarks={!externalExplicitSave && !partnerReadOnlyJourney && !partnerInternalStageOne && !partnerManagedJourney}
              onDirtyChange={setSpotDirty}
              onSubmitStart={() => setSpotSubmitting(true)}
              onInvalidField={(message) => setErrorNotice(message)}
            />
            <div className="mt-3">{spotContent}</div>
            {!inlineStageOneAttachments && !partnerReadOnlyJourney && !partnerManagedJourney && !partnerInternalStageOne ? <OperationsClaimStageOneAttachments claimId={claimId} /> : null}

            {stageOneActivityBeforeSave ? <div className="mt-2">{stageActivity}</div> : null}
            {!inlineStageOneAttachments ? (            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#D9E3F0] pt-3">
              <button
                type="button"
                onClick={cancelStage}
                className="rounded-lg border border-[#B8C5D6] bg-white px-4 py-2 text-[11px] font-semibold text-[#071D49] disabled:opacity-50"
              >Cancel</button>
              <FormSubmitButton
                form="spot-intimation-form"
                label="Save Details"
                pendingLabel="Saving..."
                forcePending={spotSubmitting || spotActionPending || stageSubmitting}
                disabled={externalExplicitSave ? !spotDirty : trackChanges && !spotCurrentEditable && !spotDirty}
                className="rounded-lg bg-[#071D49] px-4 py-2 text-[11px] font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>) : null}
          </>
        ) : null}

        {selected.key === "claim_intimation" && !partnerReadOnlyJourney && !partnerManagedJourney ? <div className="mt-3">{stageThreeActivityInDocuments && isValidElement<{ activityAfterDocuments?: ReactNode }>(claimIntimationContent) ? cloneElement(claimIntimationContent, { activityAfterDocuments: stageActivity }) : claimIntimationContent}</div> : null}

        {partnerReadOnlyJourney ? (
          <div className="rounded-xl border border-[#D9E6F7] bg-white p-4">
            <p className="text-xs font-semibold text-[#17365D]">{selected.label}</p>
            <p className="mt-1 text-[11px] text-[#64748B]">Partner claim progress and saved details. Stage modifications are controlled by the Customer and Operations workflows.</p>
            {selectedDetails.length ? selectedDetails.map((row, i) => (
              <dl key={i} className="mt-3 grid gap-2 sm:grid-cols-2">
                {Object.entries(row.details ?? {}).filter(([key, value]) => fields[selected.key]?.some((field) => field.name === key) && (typeof value === "string" || typeof value === "number" || typeof value === "boolean")).map(([key, value]) => (
                  <div key={key} className="min-w-0 rounded-lg border border-[#E2EAF4] bg-white p-2">
                    <dt className="text-[10px] text-[#64748B]">{key.replace(/_/g, " ")}</dt>
                    <dd className="break-words text-xs font-medium text-[#17365D]">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            )) : <p className="mt-3 text-xs text-[#64748B]">No saved stage details available.</p>}
          </div>
        ) : null}
        {stageEditable ? (
          <form id={completedOperationsDetails ? "operations-completed-stage-form" : undefined} ref={stageFormRef} action={formAction} onInput={(event) => updateFormDirty(event.currentTarget)} onChange={(event) => updateFormDirty(event.currentTarget)} onInvalidCapture={(event) => { event.preventDefault(); const target=event.target; const invalid=target instanceof HTMLInputElement?surveyorContactError(target.name,target.value):null; setErrorNotice(invalid??"Please complete all required fields before saving this stage."); }} onSubmit={(event)=>{const data=new FormData(event.currentTarget);for(const field of ["surveyor_phone","surveyor_email"]){const invalid=surveyorContactError(field,String(data.get(field)??""));if(invalid){event.preventDefault();setErrorNotice(invalid);return;}}}} className="mt-3 rounded-xl border border-[#D9E6F7] bg-white p-3" data-completed-stage-details={completedOperationsDetails ? "true" : undefined}>
            {completedOperationsDetails ? <div className="operations-stage-details-heading"><h3>{selected.label} Details</h3></div> : null}
            <input type="hidden" name="milestone_key" value={selected.key} />
            <input type="hidden" name="next_status" value={stageTarget ?? ""} />
            <input type="hidden" name="save_only" value={partnerManagedJourney || selectedSaveOnly ? "true" : "false"} />
            <input type="hidden" name="notes" value={selectedSaveOnly ? `Operations edited ${selected.label} details.` : `Operations completed ${selected.label} and opened the next journey stage.`} />
            <div data-completed-stage-fields={completedOperationsDetails ? "true" : undefined} className={selected.key === "delivery_order" || selected.key === "work_approval" ? "w-full overflow-x-auto pb-1" : ""}>
            <div className={`grid min-w-0 items-start gap-2 ${selected.key === "payment_encashment" || selected.key === "billing" || selected.key === "delivery_order" || selected.key === "spot_status" ? "" : "sm:grid-cols-2"} ${selected.key === "spot_status" ? "grid-cols-4 gap-2 items-start" : selected.key === "delivery_order" ? "min-w-[720px] grid-cols-[repeat(3,minmax(0,1fr))] gap-2 items-start" : selected.key === "payment_encashment" ? "w-full grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1.05fr)_minmax(0,0.85fr)] gap-2 items-start" : selected.key === "work_approval" ? "min-w-[900px] !grid-cols-5 items-start" : selected.key === "billing" ? "grid-cols-3 gap-2" : selected.key === "repair_ri" ? "lg:grid-cols-3" : selected.key === "vehicle_delivery" ? "lg:grid-cols-2" : "lg:grid-cols-3 2xl:grid-cols-4"}`}>
              {fields[selected.key].map((field) => {
                const value = field.name === "insurer_claim_no" ? insurerClaimNo ?? fieldValue(selectedDetails, field.name) : fieldValue(selectedDetails, field.name);
                const internalStageTwoSurveyorField = selected.key === "spot_status" && !hasExternalVisualProgress && internalSpotStatusSurveyorFields.has(field.name);
                const required = requiredFields[selected.key]?.includes(field.name) || internalStageTwoSurveyorField;
                const displayLabel = internalStageTwoSurveyorField ? field.label.replace(" (Optional)", "") : field.label;
                if (field.type === "yesno") {
                  const yesChecked = value === "true" || value === "yes";
                  const noChecked = value === "false" || value === "no";
                  return (
                    <fieldset key={field.name} className={`min-w-0 w-full ${selected.key === "payment_encashment" || selected.key === "delivery_order" || selected.key === "vehicle_delivery" || selected.key === "work_approval" ? "" : "max-w-[254px]"}`}>
                      <legend className={`block max-w-full whitespace-nowrap text-[9px] font-semibold uppercase leading-4 tracking-[0.01em] text-[#174EA6] ${selected.key === "payment_encashment" ? "min-h-8 whitespace-normal break-words" : "h-4 max-sm:h-auto max-sm:whitespace-normal"}`}>
                        {displayLabel}{required ? <span className="ml-1 text-rose-600">*</span> : null}
                      </legend>
                      <div className={`mt-1 grid w-full min-w-0 grid-cols-2 ${selected.key === "payment_encashment" ? "gap-1" : "gap-2"}`}>
                        <label className={`flex h-[34px] cursor-pointer items-center justify-center rounded-[4px] border border-[#D9E3F0] bg-white text-[12px] font-semibold normal-case tracking-normal text-[#071D49] has-[:checked]:border-[#174EA6] has-[:checked]:bg-[#EEF4FF]`}>
                          <input className="sr-only" type="radio" name={field.name} value="true" defaultChecked={yesChecked} required={required} />Yes
                        </label>
                        <label className={`flex h-[34px] cursor-pointer items-center justify-center rounded-[4px] border border-[#D9E3F0] bg-white text-[12px] font-semibold normal-case tracking-normal text-[#071D49] has-[:checked]:border-[#174EA6] has-[:checked]:bg-[#EEF4FF]`}>
                          <input className="sr-only" type="radio" name={field.name} value="false" defaultChecked={noChecked} required={required} />{field.name === "vehicle_received" ? "Not Yet" : "No"}
                        </label>
                      </div>
                    </fieldset>
                  );
                }
                const useAppDatePicker = field.type === "date";
                return (
                  <label key={field.name} className={`min-w-0 w-full whitespace-nowrap ${selected.key === "billing" || selected.key === "work_approval" ? "flex flex-col" : "block max-sm:whitespace-normal"} ${selected.key === "payment_encashment" || selected.key === "spot_status" ? "!whitespace-normal" : ""} ${selected.key === "spot_status" || selected.key === "billing" || selected.key === "payment_encashment" || selected.key === "delivery_order" || selected.key === "work_approval" ? "" : field.type === "date" ? selected.key === "repair_ri" ? "" : selected.key === "vehicle_delivery" ? "" : "max-w-[260px]" : "max-w-[320px]"} ${selected.key === "spot_status" ? "text-[8px]" : "text-[9px]"} font-semibold uppercase leading-4 tracking-[0.01em] text-[#174EA6]`}>
                    <span className={selected.key === "spot_status" ? "block min-h-8 lg:min-h-4 leading-4 break-words" : selected.key === "payment_encashment" ? "block min-h-8 whitespace-normal break-words leading-4" : ""}>{displayLabel}{required && !displayLabel.includes("*") ? <span className="ml-1 text-rose-600">*</span> : null}</span>
                    {useAppDatePicker ? (
                      <span className={selected.key === "payment_encashment" || selected.key === "delivery_order" || selected.key === "spot_status" ? "mt-1 block w-full min-w-0" : ""}><AppStyleDateInput name={field.name} value={value} required={required} compact billingCompact={selected.key === "billing"} vehicleDeliveryCompact={selected.key === "vehicle_delivery"} /></span>
                    ) : field.type === "select" ? (
                      <select name={field.name} defaultValue={value} required={required} className={`${selected.key === "billing" ? "h-[34px] text-[11px]" : "h-[34px] text-[12px]"} mt-1 w-full rounded-[4px] border border-[#D9E3F0] bg-white px-2 font-medium normal-case tracking-normal text-[#071D49] outline-none focus:border-[#174EA6]`}>
                        <option value="" disabled>Select</option>
                        <option value={field.name === "cashless" ? "true" : "yes"}>Yes</option>
                        <option value={field.name === "cashless" ? "false" : "no"}>No</option>
                      </select>
                    ) : (
                      <input
                        name={field.name}
                        type={field.type ?? "text"}
                        pattern={field.name==="surveyor_phone"?SURVEYOR_PHONE_PATTERN:field.name==="surveyor_email"?SURVEYOR_EMAIL_PATTERN:undefined}
                        maxLength={field.name==="surveyor_phone"?10:field.name==="surveyor_email"?254:undefined}
                        inputMode={field.name==="surveyor_phone"?"numeric":field.name==="surveyor_email"?"email":undefined}
                        defaultValue={field.type === "date" ? toDateValue(value) : value}
                        required={required}
                        onClick={field.type === "date" ? (event) => event.currentTarget.showPicker?.() : undefined}
                        className="mt-1 block h-[34px] w-full min-w-0 rounded-[4px] border border-[#D9E3F0] bg-white px-2 text-[12px] font-medium normal-case tracking-normal text-[#071D49] outline-none focus:border-[#174EA6]"
                      />
                    )}
                  </label>
                );
              })}
              {selected.key === "billing" && unrestrictedStageEditing && !partnerReadOnlyJourney && !partnerManagedJourney ? <ExternalClaimBillUpload mode="operations" claimId={claimId} documents={billDocuments} compact /> : null}
            </div>
            </div>

            {!completedOperationsDetails ? <div className={selected.key === "spot_status" || selected.key === "delivery_order" || selected.key === "vehicle_delivery" || selected.key === "payment_encashment" || selected.key === "work_approval" ? "mt-3 flex min-h-10 flex-wrap items-center justify-end gap-2" : "mt-4 flex min-h-10 flex-wrap items-center justify-end gap-2 border-t border-[#D9E3F0] pt-3"}>
              {(trackChanges || selected.key === "work_approval") ? <button type="button" onClick={cancelStage} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#B9CBE2] bg-white px-4 text-[12px] font-semibold text-[#174A87]">Cancel</button> : null}
              <FormSubmitButton
                label={externalExplicitSave || completedLayout ? "Save Details" : selected.key === "work_approval" ? "Save & Continue" : selectedSaveOnly ? "Save Details" : selected.key === "payment_encashment" ? "Save & complete claim" : `Save & move to ${nextStageLabel}`}
                pendingLabel="Saving..."
                disabled={externalExplicitSave ? !formDirty : trackChanges && selectedSaveOnly && !formDirty}
                className={selected.key === "work_approval" ? "inline-flex min-h-9 min-w-[148px] items-center justify-center rounded-lg bg-[#1253A7] px-4 py-2 text-[11px] font-semibold text-white disabled:opacity-60" : "inline-flex min-h-9 items-center justify-center rounded-lg bg-[#071D49] px-4 py-2 text-[11px] font-semibold text-white disabled:opacity-60"}
              />
            </div> : null}
          </form>
        ) : selected.key !== "spot_intimation" && selected.key !== "claim_intimation" ? (
          <p className="mt-3 rounded-lg border border-[#E4ECF6] bg-[#FBFCFE] px-3 py-2 text-[12px] font-medium text-[#526178]">This stage will open when the previous stage is completed.</p>
        ) : null}
      </div>

      {completedOperationsDetails ? <><div className="operations-stage-activity-slot">{stageActivity}</div><div className="operations-stage-footer">
        {(trackChanges || selected.key === "work_approval") ? <button type="button" onClick={cancelStage} className="rounded-lg border border-[#B8C5D6] bg-white px-4 py-2 text-[11px] font-semibold text-[#071D49]">Cancel</button> : null}
        <FormSubmitButton form="operations-completed-stage-form" label="Save Details" pendingLabel="Saving..." forcePending={stageSubmitting} disabled={externalExplicitSave ? !formDirty : trackChanges && selectedSaveOnly && !formDirty} className="rounded-lg bg-[#071D49] px-4 py-2 text-[11px] font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-50" />
      </div></> : null}
      {!stageOneActivityBeforeSave && !stageThreeActivityInDocuments && !completedOperationsDetails ? <div className="px-4 pb-3">{stageActivity}</div> : null}
      {inlineStageOneAttachments && selected.key === "spot_intimation" && !partnerReadOnlyJourney && !partnerManagedJourney && !partnerInternalStageOne ? <div className="px-4 pb-3">            <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#D9E3F0] pt-3">
              <button
                type="button"
                onClick={cancelStage}
                className="rounded-lg border border-[#B8C5D6] bg-white px-4 py-2 text-[11px] font-semibold text-[#071D49] disabled:opacity-50"
              >Cancel</button>
              <FormSubmitButton
                form="spot-intimation-form"
                label="Save Details"
                pendingLabel="Saving..."
                forcePending={spotSubmitting || spotActionPending || stageSubmitting}
                disabled={externalExplicitSave ? !spotDirty : trackChanges && !spotCurrentEditable && !spotDirty}
                className="rounded-lg bg-[#071D49] px-4 py-2 text-[11px] font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div></div> : null}
      </div>
      <ClaimStageErrorDialog
        message={selected.key === "spot_status" && errorNotice && /^(Verify these documents before saving:|Verify first —|Verification Pending —|Verify \d+ uploaded documents? before saving)/.test(errorNotice)
          ? "Please verify all pending Stage 1 documents\nbefore continuing to Spot Status."
          : errorNotice ? summarizeClaimActionError(errorNotice) : null}
        title={selected.key === "spot_status" && errorNotice && /^(Verify these documents before saving:|Verify first —|Verification Pending —|Verify \d+ uploaded documents? before saving)/.test(errorNotice) ? "Verification Pending" : undefined}
        compact={selected.key === "spot_status" && Boolean(errorNotice && /^(Verify these documents before saving:|Verify first —|Verification Pending —|Verify \d+ uploaded documents? before saving)/.test(errorNotice))}
        onClose={() => setErrorNotice(null)}
      />
    </section>
  );
}

function stageOwnedDetails(details: StageDetail[], stageKey: StageKey, statuses: readonly string[]) {
  const explicit = details.filter((row) => row.details?.milestone_key === stageKey);
  if (explicit.length) return explicit;

  return details.filter((row) => {
    const milestoneKey = row.details?.milestone_key;
    if (typeof milestoneKey === "string" && milestoneKey.trim()) return false;
    const verificationType = row.details?.verification_type;
    if (typeof verificationType === "string" && verificationType.trim()) return false;
    return statuses.includes(row.stage ?? "");
  });
}

function fieldValue(candidates: StageDetail[], fieldName: string) {
  const aliases = fieldAliases[fieldName] ?? [fieldName];
  for (const row of candidates) {
    for (const alias of aliases) {
      const value = row.details?.[alias];
      if (typeof value === "string" && value.trim()) return value;
      if (typeof value === "number") return String(value);
      if (typeof value === "boolean") return value ? "yes" : "no";
    }
  }
  return "";
}

function toDateValue(value: string) {
  if (!value) return "";
  const dateOnly = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (dateOnly) return dateOnly;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function AppStyleDateInput({ name, value, required, compact = false, billingCompact = false, vehicleDeliveryCompact = false }: { name: string; value: string; required?: boolean; compact?: boolean; billingCompact?: boolean; vehicleDeliveryCompact?: boolean }) {
  const [dateValue, setDateValue] = useState(() => toDateValue(value));
  return (
    <span className={`relative flex ${billingCompact ? "mt-1 h-[34px] max-w-full px-2" : vehicleDeliveryCompact ? "h-[34px] max-w-full px-3" : "h-[34px] max-w-full px-2"} w-full items-center justify-between rounded-[4px] border border-[#D9E3F0] bg-white normal-case tracking-normal text-[#071D49] focus-within:border-[#174EA6]`}>
      <span className={`${billingCompact ? "text-[11px]" : "text-[12px]"} font-medium ${dateValue ? "text-[#071D49]" : "text-[#7B8BA3]"}`}>{dateValue ? formatDisplayDate(dateValue) : "Select date"}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-none stroke-[#526178] stroke-[1.8]"><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 3v6M16 3v6M4 10h16" /></svg>
      <input
        aria-label="Select date"
        name={name}
        type="date"
        value={dateValue}
        onChange={(event) => setDateValue(event.target.value)}
        required={required}
        onClick={(event) => event.currentTarget.showPicker?.()}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#174EA6]"
      />
    </span>
  );
}

function formatDisplayDate(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function StageOneForm({ completedInternalInjury = false, claimId, stage, active, detail, spotDetails, next, accidentAt, spotIntimationAt, formAction, standalone = false, independentRemarks = false, synchronizedRemarks, onRemarksSave, onSubmitStart, onInvalidField, onDirtyChange }: { completedInternalInjury?: boolean; claimId: string; stage: (typeof stages)[number]; active: (typeof stages)[number]; detail: StageDetail | undefined; spotDetails?: InternalSpotIntimationDetails | null; next?: ClaimStatus; accidentAt?: string | null; spotIntimationAt?: string | null; formAction: (formData: FormData) => void; standalone?: boolean; independentRemarks?: boolean; synchronizedRemarks?: string; onRemarksSave?: (value:string)=>Promise<{ok:boolean;message:string}>; onSubmitStart?: () => void; onInvalidField?: (message: string) => void; onDirtyChange?: (dirty: boolean) => void }) {
  const [location, setLocation] = useState(spotDetails?.location ?? "");
  const [driverInjured, setDriverInjured] = useState(spotDetails?.driver_injured === true);
  const [driverDeceased, setDriverDeceased] = useState(spotDetails?.driver_deceased === true);
  const [driverInjuryRemarks, setDriverInjuryRemarks] = useState(spotDetails?.driver_injury_remarks ?? "");
  const [savedRemarks, setSavedRemarks] = useState(spotDetails?.driver_injury_remarks?.trim() ?? "");
  const [editingRemarks, setEditingRemarks] = useState(!spotDetails?.driver_injury_remarks?.trim());
  const [savingRemarks, setSavingRemarks] = useState(false);
  const remarksLock = useRef(false);
  useEffect(() => {
    if (synchronizedRemarks === undefined) return;
    setSavedRemarks(synchronizedRemarks);
    setDriverInjuryRemarks(synchronizedRemarks);
    setEditingRemarks(!synchronizedRemarks.trim());
  }, [synchronizedRemarks]);
  const formRef = useRef<HTMLFormElement>(null);
  const initialSpotSignature = useRef<string | null>(null);
  useEffect(() => { if (formRef.current) initialSpotSignature.current = claimFormSignature(formRef.current); }, [claimId]);
  function updateSpotDirty() { if (formRef.current && initialSpotSignature.current !== null) onDirtyChange?.(claimFormSignature(formRef.current) !== initialSpotSignature.current); }
  useEffect(() => { updateSpotDirty(); }, [location, driverInjured, driverDeceased, driverInjuryRemarks]);
  const draftKey = `insureit:spot-intimation-draft:${claimId}`;
  const draftFields = ["incident_at", "incident_time", "spot_intimation_at", "spot_intimation_time", "driver_name", "driver_phone", "location"];

  // Document uploads refresh the server component tree. Restore unsaved form edits
  // from this tab only; do not persist drafts to the database until Save Details.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(draftKey);
      if (!raw || !formRef.current) return;
      const draft = JSON.parse(raw) as Record<string, unknown>;
      if (draft.driver_injured === "true" || draft.driver_injured === "false") setDriverInjured(draft.driver_injured === "true");
      if (draft.driver_deceased === "true" || draft.driver_deceased === "false") setDriverDeceased(draft.driver_injured === "true" && draft.driver_deceased === "true");
      if (typeof draft.driver_injury_remarks === "string") { setDriverInjuryRemarks(draft.driver_injury_remarks); if (draft.driver_injury_remarks.trim() !== savedRemarks) setEditingRemarks(true); }
      for (const name of draftFields) {
        const value = draft[name];
        if (typeof value !== "string") continue;
        const field = Array.from(formRef.current.elements).find(
          (element): element is HTMLInputElement => element instanceof HTMLInputElement && element.name === name
        );
        if (field && field.value !== value) {
          const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
          nativeSetter?.call(field, value);
          field.dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (name === "location") setLocation(value);
      }
    } catch {
      // Session storage can be disabled. The normal persisted claim values remain usable.
    }
    // Restore only on mount or when switching to a different claim.
  }, [draftKey]);

  function preserveDraft() {
    updateSpotDirty();
    const form = formRef.current;
    if (!form) return;
    const draft: Record<string, string> = {};
    for (const name of draftFields) {
      const field = Array.from(form.elements).find(
        (element): element is HTMLInputElement => element instanceof HTMLInputElement && element.name === name
      );
      if (field) draft[name] = field.value;
    }
    const injuredField = form.elements.namedItem("driver_injured");
    const deceasedField = form.elements.namedItem("driver_deceased");
    const remarksField = form.elements.namedItem("driver_injury_remarks");
    const injured = injuredField instanceof HTMLInputElement && injuredField.checked;
    const deceased = injured && deceasedField instanceof HTMLInputElement && deceasedField.checked;
    draft.driver_injured = String(injured);
    draft.driver_deceased = String(deceased);
    draft.driver_injury_remarks = deceased && remarksField instanceof HTMLTextAreaElement ? remarksField.value : "";
    try { window.sessionStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* optional browser storage */ }
  }
  async function saveRemarksOnly() {
    if (remarksLock.current || !driverInjured || !driverDeceased) return;
    const value = driverInjuryRemarks.trim();
    if (!value || value.length > 2000) { onInvalidField?.("Enter remarks of 1 to 2000 characters."); return; }
    remarksLock.current = true; setSavingRemarks(true);
    try {
      const result = await (onRemarksSave ? onRemarksSave(value) : saveOperationsSpotRemarks(claimId, value));
      if (!result.ok) { onInvalidField?.(result.message); return; }
      setSavedRemarks(value); setDriverInjuryRemarks(value); setEditingRemarks(false);
      try { const raw = window.sessionStorage.getItem(draftKey); if (raw) { const draft = JSON.parse(raw); draft.driver_injury_remarks = value; window.sessionStorage.setItem(draftKey, JSON.stringify(draft)); } } catch { /* optional storage */ }
    } catch { onInvalidField?.("Unable to save remarks. Please try again."); }
    finally { remarksLock.current = false; setSavingRemarks(false); }
  }
  const storedIncidentAt = detail?.details?.incident_at;
  const storedSpotIntimationAt = detail?.details?.spot_intimation_at;
  const incidentValue = spotDetails?.incident_at ?? accidentAt ?? (typeof storedIncidentAt === "string" ? storedIncidentAt : "");
  const spotIntimationValue = spotDetails?.spot_intimation_at ?? spotIntimationAt ?? (typeof storedSpotIntimationAt === "string" ? storedSpotIntimationAt : "");
  const groupedFieldNames = new Set(["incident_at", "incident_time", "spot_intimation_at", "spot_intimation_time"]);
  const stageOneLabelClassName = "block text-[10px] font-semibold uppercase leading-4 tracking-[0.01em] text-[#174EA6]";
  const groupedInputClassName = "h-full min-w-0 w-full border-0 bg-transparent pl-1.5 pr-1 text-[11px] font-semibold normal-case tracking-normal text-[#071D49] outline-none";

  return (
    <form ref={formRef} id="spot-intimation-form" action={formAction} onInput={preserveDraft} onChange={preserveDraft} onSubmit={(event) => { if (savingRemarks) { event.preventDefault(); return; } onSubmitStart?.(); }} onInvalidCapture={(event) => { event.preventDefault(); onInvalidField?.("Please complete all required Spot Intimation fields before saving."); }} className="mt-3 overflow-hidden rounded-2xl border border-[#BFD7F6] bg-white shadow-[0_8px_20px_rgba(23,78,166,0.05)]">
      {!standalone ? <><input type="hidden" name="next_status" value={next} /><input type="hidden" name="notes" value={`Operations updated ${active.label} and moved the claim to ${next}.`} /></> : null}
      <div className="flex items-center gap-2 border-b border-[#DCE9F8] px-3 py-2">
        <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-[#071D49]">Accident &amp; Spot Intimation Details</h3>
      </div>
      <div className="p-3">
        <div className="grid min-w-0 items-start gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <fieldset className="min-w-0">
            <legend className={stageOneLabelClassName}>Accident date &amp; time<span className="ml-1 text-rose-600">*</span></legend>
            <div className="mt-[3px] grid h-[34px] w-full grid-cols-[1.15fr_0.85fr] overflow-hidden rounded-[4px] border border-[#CEDBEC] bg-white focus-within:border-[#2F80ED]">
              <AppStyleDateInput name="incident_at" value={toDateTimeLocal(incidentValue, "date")} required compact />
              <input aria-label="Accident time" name="incident_time" type="time" defaultValue={toDateTimeLocal(incidentValue, "time")} required className={`${groupedInputClassName} border-l border-[#CEDBEC]`} />
            </div>
          </fieldset>
          <fieldset className="min-w-0">
            <legend className={stageOneLabelClassName}>Spot Intimation date &amp; time<span className="ml-1 text-rose-600">*</span></legend>
            <div className="mt-[3px] grid h-[34px] w-full grid-cols-[1.15fr_0.85fr] overflow-hidden rounded-[4px] border border-[#CEDBEC] bg-white focus-within:border-[#2F80ED]">
              <AppStyleDateInput name="spot_intimation_at" value={toDateTimeLocal(spotIntimationValue, "date")} required compact />
              <input aria-label="Spot Intimation time" name="spot_intimation_time" type="time" defaultValue={toDateTimeLocal(spotIntimationValue, "time")} required className={`${groupedInputClassName} border-l border-[#CEDBEC]`} />
            </div>
          </fieldset>
          {fields[stage.key].filter((field) => !groupedFieldNames.has(field.name)).map((field) => {
            const storedValue = detail?.details?.[field.name];
            const value = field.name === "driver_name"
              ? spotDetails?.driver_name ?? (typeof storedValue === "string" ? storedValue : "")
              : field.name === "driver_phone"
                ? spotDetails?.driver_phone ?? (typeof storedValue === "string" ? storedValue : "")
                : field.name === "location" ? location : typeof storedValue === "string" || typeof storedValue === "number" ? String(storedValue) : "";
            const required = requiredFields[stage.key]?.includes(field.name);
            if (field.name === "location") {
              return (
                <div key={field.name} className="min-w-0">
                  <label htmlFor="spot-intimation-location" className={stageOneLabelClassName}>{field.label}{required ? <span className="ml-1 text-rose-600">*</span> : null}</label>
                  <input id="spot-intimation-location" name={field.name} value={location} onChange={(event) => setLocation(event.target.value)} required={required} className="mt-[3px] h-[34px] w-full rounded-[4px] border border-[#CEDBEC] bg-white px-2.5 text-[12px] font-semibold text-[#071D49] outline-none focus:border-[#2F80ED]" />
                </div>
              );
            }
            return (
              <label key={field.name} className="min-w-0">
                <span className={stageOneLabelClassName}>{field.label}{required ? <span className="ml-1 text-rose-600">*</span> : null}</span>
                <input name={field.name} type={field.type ?? "text"} defaultValue={value} required={required} className="mt-[3px] h-[34px] w-full rounded-[4px] border border-[#CEDBEC] bg-white px-2.5 text-[12px] font-semibold normal-case tracking-normal text-[#071D49] outline-none focus:border-[#2F80ED]" />
              </label>
            );
          })}
        </div>
        <div data-driver-injury-fields data-completed-internal-injury={completedInternalInjury ? "true" : undefined} className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#DCE2EA] bg-white px-3 py-2 lg:flex-nowrap">
          <ClaimDriverInjuryArtwork />
          <label className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 border-r border-[#DCE2EA] pr-3 text-[11px] font-semibold text-[#071D49]">
            <input name="driver_injured" type="checkbox" value="true" checked={driverInjured} disabled={savingRemarks}
              onChange={(event) => {
                setDriverInjured(event.target.checked);
                if (!event.target.checked) { setDriverDeceased(false); setDriverInjuryRemarks(""); setEditingRemarks(true); }
              }}
              className="h-4 w-4 cursor-pointer accent-[#1767C8]" />
            Is the driver injured?
          </label>
          {driverInjured ? (
            <label className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 border-r border-[#DCE2EA] pr-3 text-[11px] font-semibold text-[#071D49]">
              <input name="driver_deceased" type="checkbox" value="true" checked={driverDeceased} disabled={savingRemarks}
                onChange={(event) => {
                  setDriverDeceased(event.target.checked);
                  if (!event.target.checked) { setDriverInjuryRemarks(""); setEditingRemarks(true); }
                }}
                className="h-4 w-4 cursor-pointer accent-[#1767C8]" />
              Death
            </label>
          ) : null}
          {driverInjured && driverDeceased ? (
            <div className={independentRemarks ? "min-w-[200px] flex-[1_1_350px] text-[10px] font-semibold uppercase tracking-[0.01em] text-[#174EA6]" : "min-w-[200px] flex-[1_1_350px] text-[10px] font-semibold uppercase tracking-[0.01em] text-[#174EA6]"}>
              <label htmlFor="spot-injury-remarks" className={independentRemarks ? stageOneLabelClassName : undefined}>{independentRemarks ? "Description" : "Remarks / Description"}<span className="ml-1 text-rose-600">*</span></label>
              <div className="mt-[3px] flex min-w-0 w-full items-center gap-2">
              {independentRemarks ? <div className="relative min-w-0 flex-1">
                <span aria-hidden="true" className="invisible block h-[34px] min-w-0 overflow-hidden whitespace-pre border border-transparent px-2.5 text-[12px] font-semibold normal-case tracking-normal">{driverInjuryRemarks.replace(/[\r\n]+/g, " ") || "Enter description..."}</span>
                <input id="spot-injury-remarks" type="text" readOnly={independentRemarks && (!editingRemarks || savingRemarks)} value={driverInjuryRemarks.replace(/[\r\n]+/g, " ")}
                  onChange={(event) => { const value = event.target.value; const payload = event.currentTarget.form?.elements.namedItem("driver_injury_remarks"); if (payload instanceof HTMLTextAreaElement) payload.value = value; setDriverInjuryRemarks(value); }} required maxLength={2000}
                  placeholder="Enter description..."
                  className="absolute inset-0 h-[34px] w-full min-w-0 rounded-[4px] border border-[#CEDBEC] bg-white px-2.5 text-[12px] font-semibold normal-case tracking-normal text-[#071D49] outline-none focus:border-[#2F80ED]"
                  onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} />
                <textarea hidden readOnly name="driver_injury_remarks" value={driverInjuryRemarks} />
              </div> : <textarea id="spot-injury-remarks" readOnly={independentRemarks && (!editingRemarks || savingRemarks)} name="driver_injury_remarks" value={driverInjuryRemarks}
                onChange={(event) => setDriverInjuryRemarks(event.target.value)}
                required maxLength={2000} rows={2}
                placeholder="Enter details about the incident..."
                className="block min-h-[46px] min-w-0 flex-1 resize-y rounded-md border border-[#CEDBEC] bg-white px-2.5 py-1.5 text-[12px] font-medium normal-case tracking-normal text-[#071D49] outline-none focus:border-[#2F80ED]" />}
              {independentRemarks ? editingRemarks ? <button type="button" disabled={savingRemarks} onClick={() => void saveRemarksOnly()} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#1253A7] px-3 text-[11px] font-semibold normal-case text-white disabled:opacity-60"><Save size={14}/>{savingRemarks ? "Saving..." : "Save Details"}</button> : <button type="button" aria-label="Edit remarks" title="Edit remarks" onClick={() => setEditingRemarks(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#CEDBEC] bg-white text-[#1253A7]"><Pencil size={16}/></button> : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </form>
  );
}

function toDateTimeLocal(value: string, type?: string) {
  if (!value) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (part: number) => String(part).padStart(2, "0");
  if (type === "date") return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  if (type === "time") return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (type === "datetime-local") return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return value;
}
function summarizeClaimActionError(message: string): string {
  const reason = message.trim();
  // Stage 1 server feedback is already validated, including actual document
  // names. Preserve it instead of truncating it to a generic 105-char error.
  if (/^(Verification Pending|Required Details Missing|Invalid Date or Time|Action Not Allowed|Unable to Save|Unable to Advance) — /.test(reason)) {
    return reason.slice(0, 500);
  }
  const pending = /^Verify first — (\d+) uploaded documents? pending verification(?:: (.+))?\.$/.exec(reason);
  if (pending) {
    const count = Number(pending[1]);
    return pending[2]
      ? "Verification Pending — " + (count === 1 ? "Verify the " + pending[2] + " before proceeding." : count + " documents require verification: " + pending[2] + ".")
      : "Verification Pending — Verify " + count + " uploaded document" + (count === 1 ? "" : "s") + " before proceeding.";
  }
  if (/server components render|digest property|specific message is omitted/i.test(reason)) {
    return "Unable to Save — Please retry or contact support.";
  }
  const firstLine = reason.split(/[\r\n]+/)[0]?.trim() || "";
  return firstLine.length > 105 ? "Unable to Save — Please retry or contact support." : firstLine || "Unable to Save — Please retry or contact support.";
}
