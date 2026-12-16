"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { activeClaimDocuments, reuploadPendingCount } from "@/lib/operations-document-reupload-status";
import { useRouter } from "next/navigation";
import { matchesClaimIntimationDocument } from "@insureit/claim-journey";
import { completeClaimJourneyStageWithFeedback } from "@/app/claims/stage-actions";
import { ClaimStageSuccessPopup } from "@/components/claim-manager/claim-stage-success-popup";
import { ClaimStageErrorDialog } from "@/components/claim-manager/claim-stage-error-dialog";
import { finalDocumentDefinitions, finalDocumentTabs } from "./final-document-groups";
import { loadFinalClaimIntimationDetails, saveFinalDealershipDetails, saveOperationsInsurerClaimNumber, submitFinalDocumentsDraft } from "./final-documents-actions";
import { loadFinalDocumentVerificationData, type FinalVerificationData, type FinalVerificationDocument } from "./final-document-verification-data-actions";
import { Stage3DocumentVerificationGroup, type Stage3DocumentVerificationItem } from "./stage3-document-verification-group";
import { classifyStage3BulkAttachment, loadStage3UnclassifiedAttachments, type Stage3UnclassifiedAttachment } from "./stage3-bulk-classify-actions";

export type FinalDocumentRowV2 = {
  groupIndex: number;
  groupSr: number;
  type: string;
  name: string;
  status: "Pending" | "Uploaded" | "Verified";
  documentId: string | null;
  fileName: string | null;
  viewUrl: string | null;
};

export type DealershipDetailsV2 = {
  dealership_name?: string;
  dealership_address?: string;
  contact_person_name?: string;
  contact_number?: string;
};

type ActionResult = { ok: boolean; message?: string; missingFields?: string[] };

type ClaimIntimationDetails = {
  claim_intimation_date: string;
  dealership_name: string;
  dealership_location: string;
  gate_in_date: string;
  estimate_amount: string;
};

const requiredStageDetails = [
  ["claim_intimation_date", "Claim Intimation Date"],
  ["dealership_name", "Dealership Name"],
  ["dealership_location", "Dealership Location"],
  ["gate_in_date", "Gate-in Date"],
  ["estimate_amount", "Estimate Amount"],
] as const;

type DocumentVisual = {
  key: Stage3DocumentVerificationItem["visualKey"];
  accent: string;
  fallbackIcon: string;
};

export function FinalDocumentsWorkspaceV2({ claimId, rows, dealershipDetails, allowStageAdvance = true, showClaimNumberPrompt = false, externalExplicitSave = false, activityAfterDocuments }: { claimId: string; rows: FinalDocumentRowV2[]; dealershipDetails?: DealershipDetailsV2 | null; allowStageAdvance?: boolean; showClaimNumberPrompt?: boolean; externalExplicitSave?: boolean; activityAfterDocuments?: ReactNode }) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState(0);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [validateDetails, setValidateDetails] = useState(false);
  const detailsSectionRef = useRef<HTMLElement>(null);
  const [claimNumberPromptOpen, setClaimNumberPromptOpen] = useState(false);
  const [claimNumberInput, setClaimNumberInput] = useState("");
  const [advanceAfterClaimNumber, setAdvanceAfterClaimNumber] = useState(false);
  const [claimNumberError, setClaimNumberError] = useState("");
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [unclassifiedAttachments, setUnclassifiedAttachments] = useState<Stage3UnclassifiedAttachment[]>([]);
  const [classifications, setClassifications] = useState<Record<string, string>>({});
  const [verificationData, setVerificationData] = useState<FinalVerificationData | null>(null);
  const [verificationLoadError, setVerificationLoadError] = useState("");
  const dirtyDetailFieldsRef = useRef<Set<keyof ClaimIntimationDetails>>(new Set());
  const draftKey = `insureit:operations:final-documents:stage-details:${claimId}`;
  const [savedDetailsSignature, setSavedDetailsSignature] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [autoSaveError, setAutoSaveError] = useState("");
  const lastSavedSignatureRef = useRef("");
  const latestDetailsRef = useRef<ClaimIntimationDetails | null>(null);
  const autoSaveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [details, setDetails] = useState<ClaimIntimationDetails>({
    claim_intimation_date: "",
    dealership_name: dealershipDetails?.dealership_name ?? "",
    dealership_location: dealershipDetails?.dealership_address ?? "",
    gate_in_date: "",
    estimate_amount: ""
  });
  const detailsDirty = savedDetailsSignature !== null && JSON.stringify(details) !== savedDetailsSignature;
  const visibleRows = rows.filter((row) => row.groupIndex === activeTab);
  const missingDetails = requiredStageDetails.filter(([key]) => !details[key].trim());
  const invalidDetail = (key: keyof ClaimIntimationDetails) => validateDetails && missingDetails.some(([missingKey]) => missingKey === key);

  const verifiedCount = useMemo(() => {
    if (!verificationData) return rows.filter((row) => row.status === "Verified").length;
    return rows.filter((row) => {
      const matching = documentsForType(verificationData.documents, row.type);
      return matching.length > 0 && matching.every((document) => isDocumentVerified(document, verificationData));
    }).length;
  }, [rows, verificationData]);

  const reuploadCount = verificationData ? reuploadPendingCount(Array.from(new Map(rows.flatMap(row=>documentsForType(verificationData.documents,row.type)).map(document=>[document.id,document])).values())) : 0;

  // Restore only this claim's local unsaved form details (never upload files or
  // persist verification state in browser storage).
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(draftKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as { at: number; fields: Partial<ClaimIntimationDetails> };
      if (!saved.at || Date.now() - saved.at > 24 * 60 * 60 * 1000 || !saved.fields) {
        window.sessionStorage.removeItem(draftKey);
        return;
      }
      const allowed = ["claim_intimation_date", "dealership_name", "dealership_location", "gate_in_date", "estimate_amount"] as const;
      for (const key of allowed) {
        if (typeof saved.fields[key] === "string") dirtyDetailFieldsRef.current.add(key);
      }
      setDetails(current => {
        const next = { ...current };
        for (const key of allowed) if (typeof saved.fields[key] === "string") next[key] = saved.fields[key];
        return next;
      });
    } catch { /* Draft recovery is optional; never block claim work. */ }
  }, [draftKey]);

  useEffect(() => {
    let cancelled = false;

    loadFinalClaimIntimationDetails(claimId).then((detailsResponse) => {
      if (cancelled || !detailsResponse.ok || !detailsResponse.details) return;
      const loadedDetails = detailsResponse.details;
      setSavedDetailsSignature(JSON.stringify(loadedDetails));
      setDetails((current) => {
        const next = { ...current };
        (Object.keys(loadedDetails) as (keyof ClaimIntimationDetails)[]).forEach((key) => {
          if (!dirtyDetailFieldsRef.current.has(key)) next[key] = loadedDetails[key];
        });
        return next;
      });
    });

    return () => { cancelled = true; };
  }, [claimId]);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      loadStage3UnclassifiedAttachments(claimId),
      loadFinalDocumentVerificationData(claimId),
    ]).then(([attachmentResponse, verificationResponse]) => {
      if (cancelled) return;
      if (attachmentResponse.ok) setUnclassifiedAttachments(attachmentResponse.attachments ?? []);
      if (verificationResponse.ok) {
        setVerificationData(verificationResponse.data);
        setVerificationLoadError("");
      } else {
        setVerificationLoadError(verificationResponse.message);
      }
    });

    return () => { cancelled = true; };
  }, [claimId, rows]);

  useEffect(() => {
    if (!successNotice) return;
    const timer = window.setTimeout(() => setSuccessNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [successNotice]);

  function updateStageDetail<K extends keyof ClaimIntimationDetails>(key: K, value: ClaimIntimationDetails[K]) {
    setAutoSaveStatus("idle");
    setAutoSaveError("");
    dirtyDetailFieldsRef.current.add(key);
    setDetails((current) => {
      const next = { ...current, [key]: value };
      latestDetailsRef.current = next;
      try { window.sessionStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), fields: next })); } catch {}
      return next;
    });
  }

  function baseForm() {
    const formData = new FormData();
    formData.set("claimId", claimId);
    return formData;
  }

  function stageDetailsForm(snapshot: ClaimIntimationDetails = details) {
    const formData = baseForm();
    formData.set("claim_intimation_date", snapshot.claim_intimation_date);
    formData.set("dealership_name", snapshot.dealership_name);
    formData.set("dealership_location", snapshot.dealership_location);
    formData.set("gate_in_date", snapshot.gate_in_date);
    formData.set("estimate_amount", snapshot.estimate_amount);
    return formData;
  }

  function run(label: string, action: () => Promise<ActionResult>, onSuccess?: () => void) {
    setResult(null);
    setPendingAction(label);
    startTransition(async () => {
      let response: ActionResult;
      try {
        response = await action();
      } catch (error) {
        console.error("Final document operation rejected", { claimId, action: label, error });
        response = { ok: false, message: "The request could not be completed. Your entered details are preserved; please try again." };
      }
      setPendingAction(null);
      if (response.ok) {
        setResult(null);
        setSuccessNotice(response.message || "Changes saved successfully.");
        onSuccess?.();
        setTimeout(() => router.refresh(), 0);
        return;
      }
      setResult({ ok: false, message: response.message || "Unable to save changes. Please try again." });
    });
  }

  function classifyAttachment(documentId: string) {
    const documentType = classifications[documentId] ?? "";
    if (!documentType) {
      setResult({ ok: false, message: "Choose a document category before classifying." });
      return;
    }
    const formData = new FormData();
    formData.set("claimId", claimId);
    formData.set("documentId", documentId);
    formData.set("documentType", documentType);
    run(`classify-${documentId}`, () => classifyStage3BulkAttachment(formData), () => {
      setUnclassifiedAttachments((current) => current.filter((item) => item.id !== documentId));
      setClassifications((current) => {
        const next = { ...current };
        delete next[documentId];
        return next;
      });
    });
  }

  // Write complete Stage 3 details automatically; incomplete edits remain in the
  // existing claim-specific session draft until they can pass server validation.
  // Serialize writes so an older request cannot finish after a newer edit.
  useEffect(() => {
    if (externalExplicitSave || !allowStageAdvance || !dirtyDetailFieldsRef.current.size) return;
    const snapshot = { ...details };
    latestDetailsRef.current = snapshot;
    const complete = Object.values(snapshot).every((value) => value.trim().length > 0);
    const validDates = /^\d{4}-\d{2}-\d{2}$/.test(snapshot.claim_intimation_date)
      && /^\d{4}-\d{2}-\d{2}$/.test(snapshot.gate_in_date);
    const amount = Number(snapshot.estimate_amount);
    if (!complete || !validDates || !Number.isFinite(amount) || amount < 0) return;
    const signature = JSON.stringify(snapshot);
    if (signature === lastSavedSignatureRef.current) return;

    const timer = window.setTimeout(() => {
      autoSaveQueueRef.current = autoSaveQueueRef.current.then(async () => {
        if (signature === lastSavedSignatureRef.current) return;
        setAutoSaveStatus("saving");
        try {
          const response = await saveFinalDealershipDetails(stageDetailsForm(snapshot));
          if (!response.ok) throw new Error(response.message || "Unable to save stage details.");
          lastSavedSignatureRef.current = signature;
          setSavedDetailsSignature(signature);
          // Only clear the draft that actually reached the server.
          if (JSON.stringify(latestDetailsRef.current) === signature) {
            try { window.sessionStorage.removeItem(draftKey); } catch {}
            setAutoSaveStatus("saved");
            setAutoSaveError("");
          }
        } catch (error) {
          setAutoSaveStatus("error");
          console.error("Claim intimation automatic save failed", error);
          setAutoSaveError("Automatic save failed. Your draft is kept in this browser tab.");
        }
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [claimId, details, draftKey, allowStageAdvance, externalExplicitSave]);

  function closeClaimNumberPrompt(advanceToWorkApproval = advanceAfterClaimNumber) {
    setClaimNumberPromptOpen(false);
    setAdvanceAfterClaimNumber(false);
    if (advanceToWorkApproval) {
      // Navigation re-fetches the claim. A parallel refresh can restore the previous stage.
      router.replace(`/claims/${claimId}?stage=work_approval`);
      return;
    }
    router.refresh();
  }

  function addClaimNumber() {
    const entered = claimNumberInput.trim();
    if (!entered) {
      setClaimNumberError("Enter the insurer claim number.");
      return;
    }
    const data = baseForm();
    data.set("insurer_claim_no", entered);
    setClaimNumberError("");
    setPendingAction("claim-number");
    startTransition(async () => {
      try {
        const saved = await saveOperationsInsurerClaimNumber(data);
        setPendingAction(null);
        if (!saved.ok) {
          setClaimNumberError(saved.message ?? "Unable to save claim number.");
          return;
        }
        setSuccessNotice(saved.message ?? "Claim number saved.");
        closeClaimNumberPrompt(advanceAfterClaimNumber);
      } catch (error) {
        setPendingAction(null);
        setClaimNumberError(error instanceof Error ? error.message : "Unable to save claim number.");
      }
    });
  }

  function saveAndContinue() {
    setResult(null);
    setValidateDetails(true);
    if (missingDetails.length) {
      setResult({ ok: false, missingFields: missingDetails.map(([, label]) => label), message: "Please complete the required details to continue." });
      return;
    }
    setPendingAction("save-continue");
    startTransition(async () => {
      let saved: ActionResult;
      try {
        saved = await saveFinalDealershipDetails(stageDetailsForm());
      } catch (error) {
        setPendingAction(null);
        console.error("Claim intimation save failed", error);
        setResult({ ok: false, message: "Unable to save claim details. Please refresh and try again." });
        return;
      }
      if (!saved.ok) {
        setResult(saved);
        setPendingAction(null);
        return;
      }

      setSavedDetailsSignature(JSON.stringify(details));
      if (!allowStageAdvance) {
        setPendingAction(null);
        setResult(null);
        setSuccessNotice("Stage details saved.");
        if (showClaimNumberPrompt) {
          setClaimNumberError("");
          setAdvanceAfterClaimNumber(false);
          setClaimNumberPromptOpen(true);
        } else {
          router.refresh();
        }
        return;
      }

      const formData = new FormData();
      formData.set("milestone_key", "claim_intimation");
      formData.set("save_only", "false");
      formData.set("notes", "Operations completed Claim Intimation and opened Work Approval.");
      formData.set("claim_intimation_date", details.claim_intimation_date);
      formData.set("dealership_name", details.dealership_name);
      formData.set("dealership_location", details.dealership_location);
      formData.set("gate_in_date", details.gate_in_date);
      formData.set("estimate_amount", details.estimate_amount);

      try {
        const response = await completeClaimJourneyStageWithFeedback(claimId, formData);
        setPendingAction(null);
        if (!response.ok) {
          setResult({ ok: false, message: response.message ?? "Unable to complete Claim Intimation." });
          return;
        }
        try { window.sessionStorage.removeItem(draftKey); } catch {}
        setResult(null);
        setSuccessNotice(response.advanced ? "Claim Intimation completed. Work Approval is now open." : "Stage details saved.");
        if (showClaimNumberPrompt) {
          setClaimNumberError("");
          setAdvanceAfterClaimNumber(true);
          setClaimNumberPromptOpen(true);
        } else {
          // The stage query navigation refreshes the server tree without racing a second refresh.
          router.replace(`/claims/${claimId}?stage=work_approval`);
        }
      } catch (error) {
        setPendingAction(null);
        console.error("Claim intimation completion failed", error);
        setResult({ ok: false, message: "Unable to complete Claim Intimation. Please refresh and try again." });
      }
    });
  }

  return (
    <div className="space-y-3">
      {claimNumberPromptOpen ? (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-[#07152F]/60 px-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="claim-number-modal-title" aria-describedby="claim-number-modal-subtitle" className="w-full max-w-sm rounded-2xl border border-[#D9E6F7] bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#EAF2FF] text-[#174EA6]">#</span><h2 id="claim-number-modal-title" className="text-[16px] font-bold text-[#071D49]">Claim Number</h2></div>
            <p id="claim-number-modal-subtitle" className="mb-4 text-[12px] leading-5 text-[#52647C]">Have you received the claim number from the insurance company? Add it now, or update it later.</p>
            <label className="block text-[11px] font-semibold text-[#174EA6]">Insurance Claim Number
              <input autoFocus type="text" value={claimNumberInput} maxLength={120} onChange={(event) => { setClaimNumberInput(event.target.value); setClaimNumberError(""); }} placeholder="Enter claim number" className="mt-1.5 h-10 w-full rounded-lg border border-[#D9E3F0] bg-white px-3 text-[12px] font-medium text-[#071D49] outline-none focus:border-[#174EA6]" />
            </label>
            
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button type="button" disabled={isPending} onClick={() => closeClaimNumberPrompt()} className="h-10 rounded-lg border border-[#CFD9E8] bg-white text-[12px] font-semibold text-[#071D49] disabled:opacity-50">Not Now</button>
              <button type="button" disabled={isPending} onClick={addClaimNumber} className="h-10 rounded-lg bg-[#071D49] text-[12px] font-semibold text-white disabled:opacity-50">{pendingAction === "claim-number" ? "Saving..." : "Add"}</button>
            </div>
          </section>
        </div>
      ) : null}
      <section data-claim-intimation-details="true" ref={detailsSectionRef} className="rounded-2xl border border-[#DFE8F4] bg-white p-4 shadow-[0_8px_22px_rgba(7,29,73,0.035)]">
        <h2 className="text-[15px] font-semibold text-[#071D49]">Stage Details</h2>
        <span role="status" aria-live="polite" className="sr-only">{autoSaveStatus === "saving" ? "Saving automatically…" : autoSaveStatus === "saved" ? "Saved" : autoSaveStatus === "error" ? "Save failed — draft retained" : ""}</span>
        {autoSaveStatus === "error" ? <p role="alert" className="mt-2 text-[11px] text-red-700">{autoSaveError}</p> : null}
        <div className="mt-2 grid gap-3 md:grid-cols-5">
          <DateField label="Claim Intimation Date" invalid={invalidDetail("claim_intimation_date")} value={details.claim_intimation_date} onChange={(value) => updateStageDetail("claim_intimation_date", value)} />
          <Field label="Dealership Name" invalid={invalidDetail("dealership_name")} value={details.dealership_name} onChange={(value) => updateStageDetail("dealership_name", value)} />
          <Field label="Dealership Location" invalid={invalidDetail("dealership_location")} value={details.dealership_location} onChange={(value) => updateStageDetail("dealership_location", value)} />
          <DateField label="Gate-in Date" invalid={invalidDetail("gate_in_date")} value={details.gate_in_date} onChange={(value) => updateStageDetail("gate_in_date", value)} />
          <Field label="Estimate Amount" invalid={invalidDetail("estimate_amount")} value={details.estimate_amount} onChange={(value) => updateStageDetail("estimate_amount", value.replace(/[^0-9.]/g, ""))} inputMode="decimal" />
        </div>
      </section>

      {unclassifiedAttachments.length ? (
        <section className="rounded-2xl border border-amber-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[#071D49]">Unclassified Claim Attachments</h2>
              <p className="text-[12px] text-[#6E5A2B]">Assign each bulk-uploaded file to the correct verification category before verifying it.</p>
            </div>
            <span className="rounded-full border border-amber-200 bg-white px-2 py-1 text-[11px] font-semibold text-amber-800">{unclassifiedAttachments.length} pending</span>
          </div>
          <div className="mt-3 space-y-2">
            {unclassifiedAttachments.map((document) => (
              <div key={document.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-100 bg-white px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[#071D49]">{document.fileName}</span>
                <a href={document.viewUrl} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-[#174EA6]">Preview</a>
                <select value={classifications[document.id] ?? ""} onChange={(event) => setClassifications((current) => ({ ...current, [document.id]: event.target.value }))} className="h-8 rounded-md border border-[#B8C5D6] bg-white px-2 text-[11px] font-medium text-[#071D49]">
                  <option value="" disabled>Assign category</option>
                  {finalDocumentDefinitions.map((definition) => <option key={definition.type} value={definition.type}>{definition.name}</option>)}
                </select>
                <button type="button" disabled={isPending && pendingAction === `classify-${document.id}`} onClick={() => classifyAttachment(document.id)} className="h-8 rounded-md bg-[#071D49] px-3 text-[11px] font-semibold text-white disabled:opacity-60">{isPending && pendingAction === `classify-${document.id}` ? "Classifying..." : "Classify"}</button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-[#DFE8F4] bg-white px-4 py-3 shadow-[0_10px_24px_rgba(7,29,73,0.04)]">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.02em] text-[#071D49]">Document Verification</h1>
          <div className="flex flex-wrap items-center justify-end gap-2">{reuploadCount > 0 ? <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[10px] font-semibold text-red-700">Re-upload Pending {reuploadCount}</div> : null}
          <div className="flex items-center gap-1.5 rounded-lg bg-[#F4F7FC] px-2.5 py-1.5">
            <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-[#68758A]">Documents Verified</span>
            <span className="text-[12px] font-semibold text-[#071D49]">{verifiedCount} / {rows.length}</span>
          </div></div>
        </div>
        <div className="grid overflow-hidden rounded-xl border border-[#D9E3F0] md:grid-cols-5">{finalDocumentTabs.map((tab, index) => <button key={tab} type="button" onClick={() => setActiveTab(index)} className={`flex items-center gap-2 px-4 py-3 text-left text-[12px] font-semibold ${activeTab === index ? "bg-[#071D49] text-white" : "border-l border-[#D9E3F0] bg-[#FBFCFE] text-[#071D49]"}`}><span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] ${activeTab === index ? "bg-white text-[#071D49]" : "bg-[#EEF4FF] text-[#071D49]"}`}>{index + 1}</span>{tab}</button>)}</div>
        {verificationData ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRows.map((row) => {
              const visual = documentVisual(row);
              const item: Stage3DocumentVerificationItem = {
                key: `stage3-${row.groupIndex}-${row.groupSr}`,
                visualKey: visual.key,
                verificationKey: verificationKeyFor(row.type),
                title: row.name,
                icon: visual.fallbackIcon,
                accent: visual.accent,
                documentType: row.type,
                documents: documentsForType(verificationData.documents, row.type),
              };
              return <Stage3DocumentVerificationGroup key={row.type} item={item} claim={verificationData.claim} verifications={verificationData.verifications} />;
            })}
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-[#E2EAF4] bg-[#FBFCFE] px-4 py-5 text-center text-[11px] font-semibold text-[#68758A]">{verificationLoadError ? "Unable to load documents. Please retry or refresh the claim." : "Loading documents..."}</div>
        )}

        {activityAfterDocuments ? <div data-claim-intimation-activity="true" className="mt-3">{activityAfterDocuments}</div> : null}
        <div data-claim-intimation-footer="true" className="mt-4 flex justify-end"><div className="flex items-center gap-3"><button type="button" disabled={isPending} onClick={() => { setValidateDetails(false); run("draft", () => submitFinalDocumentsDraft(stageDetailsForm())); }} className="rounded-lg border border-[#D9E3F0] bg-white px-5 py-2 text-[12px] font-semibold text-[#071D49] transition disabled:cursor-not-allowed disabled:bg-[#F1F4F8] disabled:text-[#8A97A8] disabled:opacity-70">{isPending && pendingAction === "draft" ? "Saving..." : "Save as Draft"}</button><button type="button" onClick={() => { try { window.sessionStorage.removeItem(draftKey); } catch {} if (externalExplicitSave) { if (savedDetailsSignature) { const saved=JSON.parse(savedDetailsSignature) as ClaimIntimationDetails; dirtyDetailFieldsRef.current.clear(); latestDetailsRef.current=saved; setDetails(saved); setValidateDetails(false); setResult(null); } } else router.push("/claims"); }} className="rounded-lg border border-[#B9CBE2] bg-white px-4 py-2 text-[12px] font-semibold text-[#174A87]">Cancel</button><button type="button" disabled={isPending || (externalExplicitSave ? !detailsDirty || missingDetails.length>0 || !Number.isFinite(Number(details.estimate_amount)) || Number(details.estimate_amount)<0 : (!allowStageAdvance && !detailsDirty && !showClaimNumberPrompt))} onClick={saveAndContinue} className="rounded-lg bg-[#071D49] px-5 py-2 text-[12px] font-semibold text-white disabled:bg-[#A9B4C5]">{isPending && pendingAction === "save-continue" ? "Saving..." : "Save Details"}</button></div></div>
      </section>

      <ClaimStageErrorDialog
        message={claimNumberError || (!result?.ok ? result?.message : null) || (verificationLoadError ? "Unable to load documents. Please refresh and try again." : "")}
        title={result?.missingFields?.length && !claimNumberError ? "Missing Details" : undefined}
        fields={!claimNumberError ? result?.missingFields : undefined}
        onClose={() => {
          if (claimNumberError) setClaimNumberError("");
          else if (result && !result.ok) {
            const focusMissing = Boolean(result.missingFields?.length);
            setResult(null);
            if (focusMissing) requestAnimationFrame(() => detailsSectionRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
          }
          else setVerificationLoadError("");
        }}
      />
      {successNotice ? <ClaimStageSuccessPopup message={successNotice} /> : null}
    </div>
  );
}

function documentsForType(documents: FinalVerificationDocument[], documentType: string) {
  return activeClaimDocuments(documents).filter((document) => matchesClaimIntimationDocument(document.document_type ?? "", documentType));
}

function isDocumentVerified(document: FinalVerificationDocument, data: FinalVerificationData) {
  const verification = data.verifications.find((row) => row.document_id === document.id);
  return document.verification_status !== "rejected" && (document.verification_status === "verified" || Boolean(verification?.is_valid));
}

function verificationKeyFor(documentType: string): Stage3DocumentVerificationItem["verificationKey"] {
  const value = documentType.toLowerCase();
  if (value.includes("spot")) return "spot";
  if (value === "rc copy" || value.includes("registration certificate")) return "rc";
  if (value.includes("insurance") || value.includes("policy copy")) return "insurance";
  if (value.includes("driving licence") || value.includes("driver licence") || value.includes("driving license") || value.includes("dl copy")) return "dl";
  if (value.includes("gr / load bill") || value.includes("load challan") || value.includes("road challan")) return "gr";
  return "document";
}

function documentVisual(row: FinalDocumentRowV2): DocumentVisual {
  const value = `${row.type} ${row.name}`.toLowerCase();
  if (value.includes("spot") || value.includes("photo")) return { key: "spot", accent: "bg-[#EAF4FF]", fallbackIcon: "📷" };
  if (value.includes("rc") || value.includes("registration") || value.includes("fitness")) return { key: "rc", accent: "bg-[#F1ECFF]", fallbackIcon: "📄" };
  if (value.includes("insurance") || value.includes("policy")) return { key: "insurance", accent: "bg-[#FFF3D9]", fallbackIcon: "📃" };
  if (value.includes("driver") || value.includes("licence") || value.includes("license")) return { key: "dl", accent: "bg-[#EAF8EF]", fallbackIcon: "🪪" };
  if (value.includes("gr") || value.includes("load bill") || value.includes("challan")) return { key: "gr", accent: "bg-[#FFF1E6]", fallbackIcon: "🚚" };
  if (value.includes("video")) return { key: "video", accent: "bg-[#F2EEFF]", fallbackIcon: "🎥" };
  if (value.includes("audio") || value.includes("voice")) return { key: "audio", accent: "bg-[#EEF4FF]", fallbackIcon: "🎙️" };
  return { key: "document", accent: "bg-[#EEF4FF]", fallbackIcon: "📄" };
}

function Field({ label, value, onChange, inputMode, invalid }: { label: string; value: string; onChange: (value: string) => void; inputMode?: "decimal" | "numeric"; invalid?: boolean }) { return <label className="block min-w-0"><span className="block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.01em] text-[#174EA6]">{label} <span className="text-red-600">*</span></span><input aria-invalid={invalid || undefined} style={invalid ? { borderColor: "#DC2626" } : undefined} value={value} inputMode={inputMode} onChange={(event) => onChange(event.target.value)} className="mt-1 h-[34px] w-full rounded-lg border border-[#D9E3F0] bg-white px-3 text-[12px] font-semibold text-[#071D49] outline-none focus:border-[#174EA6]" /></label>; }
function DateField({ label, value, onChange, invalid }: { label: string; value: string; onChange: (value: string) => void; invalid?: boolean }) {
  const matched = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const display = matched ? `${matched[3]}/${matched[2]}/${matched[1]}` : "DD/MM/YYYY";
  return <label className="block min-w-0"><span className="block whitespace-nowrap text-[9px] font-semibold uppercase tracking-[0.01em] text-[#174EA6]">{label} <span className="text-red-600">*</span></span>
    <span style={invalid ? { borderColor: "#DC2626" } : undefined} className="relative mt-1 flex h-[34px] w-full items-center justify-between rounded-lg border border-[#D9E3F0] bg-white px-3 text-[12px] font-semibold text-[#071D49] focus-within:border-[#174EA6]">
      <span aria-hidden="true">{display}</span><svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 fill-none stroke-[#526178] stroke-[1.8]"><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 3v6M16 3v6M4 10h16" /></svg>
      <input aria-label={label} aria-invalid={invalid || undefined} type="date" value={value} onChange={(event) => onChange(event.target.value)} onClick={(event) => event.currentTarget.showPicker?.()} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
    </span>
  </label>;
}
