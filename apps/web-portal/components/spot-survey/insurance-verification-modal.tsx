"use client";

import { useRouter } from "next/navigation";
import { CalendarDays, ShieldCheck, X } from "lucide-react";
import { formatIndianDate, normalizeImportedDate } from "@/lib/indian-date";
import { ClaimStageErrorDialog } from "@/components/claim-manager/claim-stage-error-dialog";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { loadInsuranceVerificationCapacity } from "@/app/claims/[id]/insurance-verification-actions";
import { verifySpotSurveyDocument } from "@/app/claims/[id]/spot-survey-actions";
import type { InsuranceVerificationCapacity } from "@/lib/insurance-verification-capacity";

type Result = { ok: boolean; message?: string };
type Status = "" | "Valid" | "Invalid";
type InsuranceState = { start: string; end: string; ncb: string; policy: string; capacity: string };

export function InsuranceVerificationModalButton({
  claimId,
  documentId,
  incidentDate,
  policyStartDate,
  policyEndDate,
  initialDetails = null,
  reverify = false,
}: {
  claimId: string;
  documentId: string;
  incidentDate?: string | null;
  policyStartDate?: string | null;
  policyEndDate?: string | null;
  initialDetails?: Record<string, unknown> | null;
  reverify?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  const [saved, setSaved] = useState(false);
  const [capacity, setCapacity] = useState<InsuranceVerificationCapacity | null>(null);
  const [capacityLoading, setCapacityLoading] = useState(false);
  const [capacityError, setCapacityError] = useState("");
  const policyStart = normalizeImportedDate(detailText(initialDetails, "insurance_start_date")) || normalizeImportedDate(policyStartDate) || toDateOnly(policyStartDate) || "";
  const policyEnd = normalizeImportedDate(detailText(initialDetails, "insurance_end_date")) || normalizeImportedDate(policyEndDate) || toDateOnly(policyEndDate) || "";
  const [insurance, setInsurance] = useState<InsuranceState>({
    start: policyStart,
    end: policyEnd,
    ncb: detailText(initialDetails, "ncb_verified"),
    policy: detailText(initialDetails, "policy_type_check"),
    capacity: detailText(initialDetails, "vehicle_capacity_value") || detailText(initialDetails, "gvw_kg"),
  });
  const incident = toDateOnly(incidentDate);

  useEffect(() => {
    if (!open || capacity) return;
    let active = true;
    setCapacityLoading(true);
    setCapacityError("");
    void loadInsuranceVerificationCapacity(claimId)
      .then((response) => {
        if (!active) return;
        if (response.ok) {
          setCapacity(response.capacity);
          setInsurance((previous) => ({
            ...previous,
            capacity: previous.capacity || response.capacity.value,
          }));
          return;
        }
        setCapacityError(response.message);
      })
      .catch(() => {
        if (active) setCapacityError("Vehicle capacity could not be loaded. Enter the value shown on the insurance copy.");
      })
      .finally(() => {
        if (active) setCapacityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, claimId, capacity]);

  const insuranceStatus = getStatus(insurance.start, insurance.end, incident);
  const dateOrderInvalid = Boolean(insurance.start && insurance.end && insurance.start > insurance.end);
  const policyDatesAvailable = Boolean(insurance.start && insurance.end);
  const incidentAvailable = Boolean(incident);
  const insuranceComplete = Boolean(
    policyDatesAvailable && incidentAvailable && insurance.ncb && insurance.policy && insurance.capacity.trim(),
  );
  const insuranceValid = Boolean(policyDatesAvailable && incidentAvailable && !dateOrderInvalid && insuranceStatus === "Valid");
  const canSave = insuranceComplete && insuranceValid;

  const message = useMemo(() => {
    if (!policyDatesAvailable) return "Select the policy start and end dates.";
    if (!incidentAvailable) return "Accident date is required to verify policy validity.";
    if (dateOrderInvalid) return "Policy start date is after the policy end date. Verification is blocked.";
    if (!insuranceValid) return "Accident date falls outside the insurance policy period. Verification is blocked.";
    if (capacityLoading && !insurance.capacity) return "Loading the selected vehicle class and capacity.";
    if (!insuranceComplete) return "Enter all required insurance details.";
    return "Insurance details are valid.";
  }, [policyDatesAvailable, incidentAvailable, dateOrderInvalid, capacityLoading, insurance.capacity, insuranceComplete, insuranceValid]);

  const modal = (
    <div className="fixed inset-0 z-[100] grid min-h-screen place-items-center overflow-y-auto bg-black/55 p-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSave || pending || result?.ok) return;
          const formData = new FormData(event.currentTarget);
          const capacityValue = insurance.capacity.trim();
          formData.set("claimId", claimId);
          formData.set("documentId", documentId);
          if (reverify) formData.set("reverify", "true");
          formData.set("vehicle_capacity_value", capacityValue);
          formData.set("vehicle_capacity_label", capacity?.label ?? "Vehicle Capacity");
          formData.set("vehicle_capacity_unit", capacity?.unit ?? "");
          formData.set("vehicle_capacity_source", capacity?.sourceField ?? "unavailable");
          formData.set("vehicle_class_code", capacity?.vehicleClassCode ?? "");
          formData.set("vehicle_class_description", capacity?.vehicleClassDescription ?? "");
          // Keep the current server-side verification contract intact while new records also carry
          // explicit class-aware capacity metadata. Historical verification logic still expects gvw_kg.
          formData.set("gvw_kg", capacityValue);
          startTransition(async () => {
            const response = await verifySpotSurveyDocument(formData);
            setResult(response);
            if (response.ok) {
              setSaved(true);
              router.refresh();
            }
          });
        }}
        role="dialog" aria-modal="true" aria-label="Insurance Copy Verification Details"
        className="w-full max-w-[620px] overflow-hidden rounded-xl bg-white shadow-[0_24px_80px_rgba(0,0,0,0.28)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E6EEF7] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#EEF4FF]"><ShieldCheck aria-hidden="true" className="h-6 w-6 text-[#2563EB]" /></div>
            <div>
              <h2 className="text-[18px] font-semibold leading-tight text-[#071D49]">Insurance Copy Verification Details</h2>
              <p className="mt-0.5 text-[11px] leading-4 text-[#4B596B]">Please verify the following details from the insurance document.</p>
            </div>
          </div>
          <button type="button" aria-label="Close insurance verification" onClick={() => setOpen(false)} className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-[#071D49] hover:bg-slate-100"><X aria-hidden="true" className="h-5 w-5" /></button>
        </div>

        <div className="max-h-[68dvh] overflow-y-auto overscroll-contain">
          <InsuranceRows
            incidentDate={incident}
            values={insurance}
            setValues={setInsurance}
            capacity={capacity}
            capacityLoading={capacityLoading}
          />
          <div className="px-4 py-2.5">
            <p role="status" className={`rounded-lg border px-3 py-2 text-[11px] font-semibold ${result?.ok || canSave ? "border-green-200 bg-green-50 text-green-700" : dateOrderInvalid || insuranceStatus === "Invalid" ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>{result?.ok ? result.message ?? "Verification completed." : message}</p>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#E6EEF7] px-4 py-2.5">
          <button type="button" onClick={() => setOpen(false)} className="h-[34px] rounded-md border border-[#B8C5D6] px-5 text-[12px] font-semibold text-[#071D49]">{result?.ok ? "Close" : "Cancel"}</button>
          <button type="submit" disabled={pending || Boolean(result?.ok) || !canSave} className="h-[34px] rounded-md bg-[#071D49] px-6 text-[12px] font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#A9B4C5] disabled:opacity-70">{pending ? "Saving..." : result?.ok ? "Saved" : "Save & Close"}</button>
        </div>
      </form>
    </div>
  );

  return (
    <div>
      <ClaimStageErrorDialog message={result && !result.ok ? result.message ?? "Verification failed." : capacityError || null} onClose={() => { if (result && !result.ok) setResult(null); else setCapacityError(""); }} />
      <button type="button" onClick={() => { setResult(null); setOpen(true); }} className={`h-8 w-full rounded-md border text-[12px] font-semibold ${saved ? "border-green-300 bg-green-50 text-green-700" : "border-[#16A36A] bg-white text-[#16895C] hover:bg-[#F2FBF7]"}`}>{reverify || saved ? "Verified" : "Verify"}</button>
      {open && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </div>
  );
}

function InsuranceRows({
  incidentDate,
  values,
  setValues,
  capacity,
  capacityLoading,
}: {
  incidentDate: string | null;
  values: InsuranceState;
  setValues: (next: InsuranceState | ((previous: InsuranceState) => InsuranceState)) => void;
  capacity: InsuranceVerificationCapacity | null;
  capacityLoading: boolean;
}) {
  const policyStatus = getStatus(values.start, values.end, incidentDate);
  const dateOrderInvalid = Boolean(values.start && values.end && values.start > values.end);
  const incidentBeforeStart = Boolean(incidentDate && values.start && incidentDate < values.start);
  const incidentAfterEnd = Boolean(incidentDate && values.end && incidentDate > values.end);
  const capacityLabel = capacity?.label ?? "Vehicle Capacity";
  const classDisplay = capacity?.vehicleClassDescription
    ? `${capacity.vehicleClassDescription}${capacity.vehicleClassCode ? ` (${capacity.vehicleClassCode})` : ""}`
    : capacity?.vehicleClassCode || "Vehicle class unavailable";

  return (
    <div className="divide-y divide-[#E6EEF7]">
      <div className="grid grid-cols-[26px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:grid-cols-[26px_minmax(0,1fr)_minmax(0,1.9fr)]">
        <NumberBadge number={1} />
        <p className="text-[12px] font-semibold text-[#071D49]">Insurance Policy Period</p>
        <div className="col-span-2 grid min-w-0 grid-cols-2 gap-2 sm:col-span-1">
          <InsuranceDateInput label="Start Date" name="insurance_start_date" value={values.start} onChange={(start) => setValues((previous) => ({ ...previous, start }))} invalid={dateOrderInvalid || incidentBeforeStart || !values.start} valid={policyStatus === "Valid" && !dateOrderInvalid} />
          <InsuranceDateInput label="End Date" name="insurance_end_date" value={values.end} onChange={(end) => setValues((previous) => ({ ...previous, end }))} invalid={dateOrderInvalid || incidentAfterEnd || !values.end} valid={policyStatus === "Valid" && !dateOrderInvalid} />
        </div>
      </div>
      <input type="hidden" name="policy_status" value={dateOrderInvalid ? "Invalid" : policyStatus} />

      <InsuranceRow number={2} label="NCB Verification">
        <select name="ncb_verified" value={values.ncb} onChange={(event) => setValues((previous) => ({ ...previous, ncb: event.target.value }))} className="h-[34px] w-full rounded-md border border-[#C9D4E3] bg-white px-2.5 text-[12px] text-[#071D49]">
          <option value="">Select</option>
          <option value="Yes">Yes</option>
          <option value="No">No</option>
        </select>
      </InsuranceRow>

      <InsuranceRow number={3} label="Hazardous or Non Hazardous Policy">
        <select name="policy_type_check" value={values.policy} onChange={(event) => setValues((previous) => ({ ...previous, policy: event.target.value }))} className="h-[34px] w-full rounded-md border border-[#C9D4E3] px-2.5 text-[12px]">
          <option value="">Select</option>
          <option>Hazardous</option>
          <option>Non Hazardous</option>
        </select>
      </InsuranceRow>

      <InsuranceRow number={4} label={capacityLabel}>
        <div>
          <div className="relative">
            <input
              name="vehicle_capacity_value"
              type="text"
              inputMode="decimal"
              value={values.capacity}
              onChange={(event) => setInsuranceValue(setValues, event.target.value)}
              placeholder={capacityLoading ? "Loading vehicle capacity..." : "Enter value shown on insurance copy"}
              className={`h-[34px] w-full rounded-md border border-[#C9D4E3] px-2.5 text-[12px] ${capacity?.unit ? "pr-20" : "pr-3"}`}
            />
            {capacity?.unit ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#68758A]">{capacity.unit}</span> : null}
          </div>
          <p className="mt-1 text-[10px] font-medium text-[#68758A]">Vehicle class: {classDisplay}. {capacity?.value ? "Prefilled from the vehicle record; adjust only if the insurance copy shows a different value." : "Enter the value shown on the insurance copy."}</p>
          
        </div>
      </InsuranceRow>


    </div>
  );
}

function setInsuranceValue(setValues: (next: InsuranceState | ((previous: InsuranceState) => InsuranceState)) => void, value: string) {
  setValues((previous) => ({ ...previous, capacity: value }));
}

function InsuranceRow({ number, label, children }: { number: number; label: string; children: ReactNode }) {
  return <div className="grid grid-cols-[26px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:grid-cols-[26px_minmax(0,1fr)_minmax(0,1.9fr)]"><NumberBadge number={number} /><p className="text-[12px] font-semibold text-[#071D49]">{label} <span className="text-red-600">*</span></p><div className="col-span-2 min-w-0 sm:col-span-1">{children}</div></div>;
}

function InsuranceDateInput({ label, name, value, onChange, invalid = false, valid = false }: { label: string; name: string; value: string; onChange: (value: string) => void; invalid?: boolean; valid?: boolean }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[10px] font-semibold text-[#071D49]">{label} <span className="text-red-600">*</span></span>
      <span className={`relative flex h-[34px] min-w-0 items-center rounded-md border bg-white pl-2 pr-7 text-[12px] text-[#071D49] focus-within:ring-2 focus-within:ring-blue-300 ${invalid ? "border-red-300" : valid ? "border-green-300" : "border-[#C9D4E3]"}`}>
        <span aria-hidden="true" className="truncate">{formatIndianDate(value) || "DD/MM/YYYY"}</span>
        <CalendarDays aria-hidden="true" className="pointer-events-none absolute right-2 h-4 w-4 text-[#2563EB]" />
        <input name={name} type="date" value={value} required aria-invalid={invalid} onChange={(event) => onChange(event.target.value)} onClick={(event) => { try { event.currentTarget.showPicker?.(); } catch { /* Native control remains available. */ } }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full" />
      </span>
    </label>
  );
}

function NumberBadge({ number }: { number: number }) {
  return <span className="grid h-[26px] w-[26px] place-items-center rounded-md bg-[#EEF4FF] text-[13px] font-semibold text-[#071D49]">{number}</span>;
}

function getStatus(startDate: string, endDate: string, incidentDate: string | null): Status {
  if (!startDate || !endDate || !incidentDate) return "";
  return incidentDate < startDate || incidentDate > endDate ? "Invalid" : "Valid";
}

function toDateOnly(value?: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function detailText(details: Record<string, unknown> | null | undefined, key: string) {
  const value = details?.[key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}
