"use client";

import { AlertTriangle, X, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updatePolicyIntakeStatus } from "@/app/policy-intakes/actions";

export function PolicyIntakeRejectButton({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const valid = reason.trim().length >= 10 && reason.trim().length <= 1000;

  const close = () => {
    if (pending) return;
    setOpen(false);
    setReason("");
    setError(null);
  };
  const reject = () => {
    if (!valid || pending) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await updatePolicyIntakeStatus(id, "rejected", reason.trim());
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setOpen(false);
        setReason("");
        router.refresh();
      } catch {
        setError("Rejection could not be confirmed. Refresh and check the Intake before retrying.");
      }
    });
  };

  return <>
    <button type="button" onClick={() => setOpen(true)}
      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-3 text-[10px] font-bold text-rose-700 hover:bg-rose-50">
      <XCircle className="h-4 w-4" />Reject Intake
    </button>
    {open ? <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 px-4"
      role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) close(); }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="reject-intake-title"
        aria-describedby="reject-intake-description"
        className="w-full max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_24px_70px_rgba(15,23,42,.25)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-700"><AlertTriangle className="h-4 w-4" /></span>
            <div>
              <h2 id="reject-intake-title" className="text-[14px] font-semibold text-[#17365D]">Reject Policy Intake?</h2>
              <p id="reject-intake-description" className="mt-1 text-[10px] leading-5 text-[#64748B]">
                This removes the Intake from pending manual onboarding. The reason will be saved with the rejected Intake for review.
              </p>
            </div>
          </div>
          <button type="button" disabled={pending} onClick={close} aria-label="Close rejection dialog"
            className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 disabled:opacity-50"><X className="h-4 w-4" /></button>
        </div>
        <label htmlFor="policy-intake-rejection-reason" className="mt-4 block text-[10px] font-semibold text-[#334155]">Reason for rejection <span className="text-rose-700">*</span></label>
        <textarea id="policy-intake-rejection-reason" autoFocus rows={3} maxLength={1000} required
          value={reason} onChange={event => setReason(event.target.value)}
          placeholder="Explain why this policy intake must be rejected..."
          className="mt-1.5 w-full resize-none rounded-xl border border-[#D8E0EA] px-3 py-2 text-[11px] outline-none focus:border-[#315B9A]" />
        <div className="mt-1 flex justify-between text-[9px] text-[#64748B]"><span>Minimum 10 characters</span><span>{reason.trim().length}/1000</span></div>
        {error ? <p role="alert" className="mt-2 rounded-lg bg-rose-50 px-3 py-2 text-[10px] font-medium text-rose-700">{error}</p> : null}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button type="button" disabled={pending} onClick={close}
            className="h-10 rounded-xl border border-[#D8E0EA] bg-white text-[10px] font-bold text-[#475569] disabled:opacity-50">Cancel</button>
          <button type="button" disabled={!valid || pending} onClick={reject}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-rose-700 text-[10px] font-bold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50">
            <XCircle className="h-3.5 w-3.5" />{pending ? "Rejecting..." : "Confirm Rejection"}
          </button>
        </div>
      </div>
    </div> : null}
  </>;
}
