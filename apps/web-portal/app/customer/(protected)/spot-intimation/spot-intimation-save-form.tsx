"use client";

import { ClaimDriverInjuryArtwork } from "@/components/claim-driver-injury-strip";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { CustomerErrorDialog } from "@/components/customer-portal/customer-error-dialog";
import type { DriverInjury } from "@/lib/customer-spot-driver-injury";
import type { SpotDraftFields, SpotDraftResult } from "./draft-actions";

export type SpotSaveState = { error: string | null; destination?: string };
const initialState: SpotSaveState = { error: null };

export function SpotIntimationSaveForm({ action, children, cancelHref, evidence, draftKey, serverDraft, saveServerDraft, driverInjury }: {
  action: (state: SpotSaveState, form: FormData) => Promise<SpotSaveState>;
  children: React.ReactNode;
  cancelHref: string;
  evidence?: React.ReactNode;
  draftKey: string;
  editMode?: boolean;
  driverInjury?: DriverInjury | null;
  serverDraft?: { fields: SpotDraftFields; updatedAt: string } | null;
  saveServerDraft?: (fields: SpotDraftFields) => Promise<SpotDraftResult>;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [injuryVisible, setInjuryVisible] = useState(driverInjury?.driver_injured === true);
  const formRef = useRef<HTMLFormElement>(null);
  const restoredDraftKey=useRef<string|null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const invalidFieldRef = useRef<HTMLInputElement | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const highlightedElement = useRef<HTMLElement | null>(null);
  const clearInvalidHighlight = useCallback(() => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = null;
    highlightedElement.current?.classList.remove("outline", "outline-2", "outline-offset-2", "outline-red-500");
    highlightedElement.current = null;
  }, []);
  const closeError = useCallback(() => {
    setDialogError(null);
    const input = invalidFieldRef.current;
    invalidFieldRef.current = null;
    if (!input?.isConnected) return;
    // Wait for the modal to unmount before restoring focus to the missing input.
    window.requestAnimationFrame(() => {
      if (!input.isConnected) return;
      clearInvalidHighlight();
      const visibleControl = (input.type === "date" || input.type === "time"
        ? input.closest("label")?.querySelector<HTMLElement>("span.mt-1")
        : input) ?? input;
      visibleControl.classList.add("outline", "outline-2", "outline-offset-2", "outline-red-500");
      highlightedElement.current = visibleControl;
      input.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      input.focus({ preventScroll: true });
      highlightTimer.current = setTimeout(clearInvalidHighlight, 2200);
    });
  }, [clearInvalidHighlight]);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncSequence = useRef(0);
  const syncQueue = useRef<Promise<void>>(Promise.resolve());
  const [syncState, setSyncState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const storageKey = "insureit:customer-spot-draft:" + draftKey;
  const fieldNames = ["accidentDate", "accidentTime", "spotDate", "spotTime", "driver", "phone", "location", "driverInjured", "driverDeceased", "driverInjuryRemarks"] as const;

  // File upload redirects to this page; preserve the unsaved fields for this claim.
  useEffect(() => {
    const form = formRef.current;
    // A server refresh must not overwrite inputs the customer is editing.
    if (!form || restoredDraftKey.current === storageKey) return;
    restoredDraftKey.current=storageKey;
    try {
      const raw = sessionStorage.getItem(storageKey);
      const local = raw ? JSON.parse(raw) as { savedAt: number; values: Record<string, string> } : null;
      const localIsRecent = Boolean(local?.savedAt && Date.now() - local.savedAt <= 30 * 60 * 1000);
      if (raw && !localIsRecent) sessionStorage.removeItem(storageKey);
      const serverAt = serverDraft?.updatedAt ? new Date(serverDraft.updatedAt).getTime() : 0;
      const values = localIsRecent && (local?.savedAt ?? 0) > serverAt ? local?.values : serverDraft?.fields;
      if (!values) return;
      for (const name of fieldNames) {
        const input = form.elements.namedItem(name);
        if (input instanceof HTMLInputElement && typeof values[name] === "string") {
          if (input.type === "checkbox") {
            input.checked = values[name] === "true";
            if (name === "driverInjured") setInjuryVisible(input.checked);
          } else input.value = values[name];
          // The date picker renders a controlled DD/MM/YYYY display.
          if (input.type === "date") input.dispatchEvent(new CustomEvent("customer-spot-draft-restore", { detail: values[name] }));
        } else if (input instanceof HTMLTextAreaElement && typeof values[name] === "string") input.value = values[name];
      }
    } catch {
      // Browser storage restrictions must not block claim entry.
    }
  }, [storageKey, serverDraft]);

  const collectDraft = (): SpotDraftFields | null => {
    const form = formRef.current;
    if (!form) return null;
    const fields = {} as SpotDraftFields;
    for (const name of fieldNames) {
      const input = form.elements.namedItem(name);
      fields[name] = input instanceof HTMLInputElement ? (input.type === "checkbox" ? String(input.checked) : input.value) : input instanceof HTMLTextAreaElement ? input.value : "";
    }
    if (fields.driverInjured !== "true") { fields.driverDeceased="false"; fields.driverInjuryRemarks=""; }
    return fields;
  };
  const saveDraft = () => {
    const values = collectDraft();
    if (!values) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify({ savedAt: Date.now(), values })); }
    catch { /* Browser storage is optional. */ }
  };
  const syncDraft = () => {
    if (!saveServerDraft || pending) return;
    const values = collectDraft();
    if (!values) return;
    const sequence = ++syncSequence.current;
    setSyncState("saving");
    // Serialize writes: a slower previous request must never overwrite newer typing.
    syncQueue.current = syncQueue.current.catch(() => {}).then(async () => {
      const result = await saveServerDraft(values);
      if (sequence === syncSequence.current) setSyncState(result.ok ? "saved" : "error");
    }).catch(() => {
      if (sequence === syncSequence.current) setSyncState("error");
    });
  };
  const queueSync = () => {
    saveDraft();
    if (syncTimer.current) clearTimeout(syncTimer.current);
    if (saveServerDraft && !pending) syncTimer.current = setTimeout(syncDraft, 650);
  };
  useEffect(() => () => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);
  return <div className="customer-workflow space-y-3"><CustomerErrorDialog message={dialogError} onClose={closeError} /><form ref={formRef} id="customer-spot-intimation-form" noValidate onSubmit={async (event) => {
    event.preventDefault(); // Prevent native form-action resetting entered values on validation errors.
    if (pending) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncSequence.current++;
    saveDraft();
    const invalid = Array.from(event.currentTarget.elements).find((element) => element instanceof HTMLInputElement && !element.checkValidity());
    if (invalid instanceof HTMLInputElement) {
      event.preventDefault();
      invalidFieldRef.current = invalid;
      setDialogError(invalid.validity.valueMissing ? "Please fill " + (invalid.getAttribute("aria-label") || invalid.name || "the required field") + "." : invalid.validationMessage);
      return;
    }
    invalidFieldRef.current = null;
    clearInvalidHighlight();
    const currentForm = event.currentTarget;
    const payload = new FormData(currentForm);
    if (payload.get("driverInjured") === "true" && !String(payload.get("driverInjuryRemarks") ?? "").trim()) {
      setDialogError("Enter remarks / description for the driver injury.");
      return;
    }
    setPending(true);
    setDialogError(null);
    let navigating = false;
    try {
      const result = await action(initialState, payload);
      if (result.error) {
        setDialogError(result.error);
      } else if (result.destination) {
        // Only clear the local draft after the backend confirms the save.
        try { window.sessionStorage.removeItem(storageKey); } catch {}
        navigating = true;
        router.push(result.destination);
      }
    } catch {
      navigating = false;
      setDialogError("Unable to save claim details. Your entries are preserved; please try again.");
    } finally {
      if (!navigating) setPending(false);
    }
  }} onInput={(event) => { if (event.target === highlightedElement.current || highlightedElement.current?.contains(event.target as Node)) clearInvalidHighlight(); queueSync(); }} onChange={queueSync} onBlurCapture={() => { if (syncTimer.current) clearTimeout(syncTimer.current); syncDraft(); }} aria-busy={pending} className="rounded-2xl border border-[#DBE4F0] bg-white p-4 shadow-[0_6px_24px_rgba(20,58,100,.04)] sm:p-5">
    {children}
    <div className="mt-1 flex min-h-12 min-w-0 flex-wrap items-center gap-3 rounded-xl border border-[#DCE2EA] bg-white px-3 py-2 lg:flex-nowrap">
      <ClaimDriverInjuryArtwork />
      <label className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 border-r border-[#DCE2EA] pr-3 text-[12px] font-medium text-[#112B51]">
        <input name="driverInjured" type="checkbox" value="true" defaultChecked={driverInjury?.driver_injured === true} onChange={event=>{setInjuryVisible(event.currentTarget.checked); if(!event.currentTarget.checked){const death=formRef.current?.elements.namedItem("driverDeceased");const remarks=formRef.current?.elements.namedItem("driverInjuryRemarks");if(death instanceof HTMLInputElement)death.checked=false;if(remarks instanceof HTMLTextAreaElement)remarks.value="";}}} className="h-4 w-4 accent-[#6552D9]"/> Is the driver injured?
      </label>
      <div className={injuryVisible ? "flex min-w-0 flex-[1_1_280px] flex-wrap items-center gap-3 lg:flex-nowrap" : "hidden"}>
        <label className="flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 border-r border-[#DCE2EA] pr-3 text-[12px] font-medium text-[#112B51]">
          <input name="driverDeceased" type="checkbox" value="true" defaultChecked={driverInjury?.driver_deceased === true} className="h-4 w-4 accent-[#6552D9]"/> Death
        </label>
        <label className="min-w-[180px] flex-[1_1_280px]">
          <span className="mb-1 block text-[11px] font-bold uppercase text-[#245BB2]">Description <span className="text-rose-500">*</span></span>
          <textarea name="driverInjuryRemarks" required={injuryVisible} maxLength={2000} defaultValue={driverInjury?.driver_injury_remarks ?? ""} placeholder="Enter details about the incident..." rows={1} className="block h-[36px] min-h-[36px] w-full resize-y rounded-md border border-[#CAD8EA] bg-white px-3 py-2 text-[13px] leading-[18px] text-[#193659] outline-none focus-visible:ring-2 focus-visible:ring-[#DCEBFF]"/>
        </label>
      </div>
    </div>
    </form>
    {evidence}
    <div className="rounded-2xl border border-[#DBE4F0] bg-white p-2.5 sm:p-3"><div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
      {pending
        ? <span aria-disabled="true" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#B9CBE2] px-6 py-3 text-[13px] font-semibold text-[#9AAAC0] sm:min-w-32">Cancel</span>
        : <Link href={cancelHref} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#B9CBE2] bg-white px-6 py-3 text-[13px] font-semibold text-[#17365D] transition hover:bg-[#F0F6FE] sm:min-w-32">Cancel</Link>}
      <button type="submit" form="customer-spot-intimation-form" disabled={pending} aria-disabled={pending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1253A7] px-6 py-3 text-[13px] font-bold text-white transition hover:bg-[#0B3884] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1253A7] disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto sm:min-w-64">
        {pending ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true"/>Saving...</> : <>Save Changes</>}
      </button>
    </div></div>
  </div>;
}
