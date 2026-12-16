"use client";
import { useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { saveOperationsInsurerClaimNumber } from "@/components/final-documents/final-documents-actions";
import { saveCustomerExternalInsurerClaimNumber } from "@/app/customer/(protected)/claims/[id]/stage/[stage]/actions";

export function ClaimNumberHeaderButton({ claimId, accountId }: { claimId: string; accountId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = () => { if (!lock.current) { setOpen(false); trigger.current?.focus(); } };
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  async function save() {
    const value = number.trim();
    if (!value || lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      if (accountId) {
        const result = await saveCustomerExternalInsurerClaimNumber(accountId, claimId, value);
        if (result.error) { setError(result.error); return; }
      } else {
        const data = new FormData();
        data.set("claimId", claimId); data.set("insurer_claim_no", value); data.set("completedHeader", "1");
        const result = await saveOperationsInsurerClaimNumber(data);
        if (!result.ok) { setError(result.message || "Unable to save claim number."); return; }
      }
      setSaved(value); setOpen(false); router.refresh();
    } catch { setError("Unable to save claim number. Please try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  if (saved) return <span role="status" className="block min-w-0"><span className="block text-[9px] font-semibold uppercase leading-[1.25] tracking-[0.045em] text-white/75">Claim No.</span><span className="mt-0.5 block break-words text-[12px] font-bold leading-4 text-white">{saved}</span></span>;
  return <>
    {!accountId ? <style>{`@keyframes claim-number-glow { 0%, 100% { box-shadow: 0 0 5px rgba(37,99,235,.35); } 50% { box-shadow: 0 0 12px 2px rgba(37,99,235,.75); } }`}</style> : null}
    <button ref={trigger} type="button" onClick={() => {setNumber("");setError("");setOpen(true);}} data-operations-claim-number-highlight={!accountId ? "true" : undefined} className={`inline-flex min-h-6 max-w-full items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${accountId ? "bg-white text-[#174A87] hover:bg-[#EAF2FF]" : "bg-[#EAF2FF] text-[#174A87] ring-1 ring-inset ring-[#174EA6] shadow-[0_0_7px_rgba(37,99,235,0.55)] hover:bg-[#EAF2FF] hover:text-[#174A87] hover:ring-0 hover:shadow-none motion-safe:hover:animate-none transition-colors motion-safe:animate-[claim-number-glow_2s_ease-in-out_3] motion-reduce:animate-none"}`}><Plus className="h-3 w-3 shrink-0" aria-hidden="true"/>Add Claim No.</button>
    {open && createPortal(<div className="fixed inset-0 z-[1100] grid place-items-center bg-[#07152F]/60 p-4" onKeyDown={event => {if(event.key === "Escape") close();}}>
      <section role="dialog" aria-modal="true" aria-label="Add Claim Number" className="w-full max-w-sm rounded-2xl border border-[#D9E6F7] bg-white p-5 text-[#071D49] shadow-2xl">
        <h2 className="text-[17px] font-bold">Add Claim Number</h2>
        <p className="mt-1 text-xs text-[#52647C]">Enter the insurer-issued claim reference.</p>
        <form onSubmit={event => {event.preventDefault();void save();}} className="mt-4 space-y-3">
          <label className="block text-xs font-semibold">Claim Number<input ref={input} value={number} onChange={event=>{setNumber(event.target.value);setError("");}} maxLength={accountId ? 80 : 120} required disabled={busy} autoComplete="off" className="mt-1 block h-10 w-full rounded-lg border border-[#CAD8EA] px-3 text-sm" placeholder="Enter claim number"/></label>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2"><button type="button" disabled={busy} onClick={close} className="rounded-lg border border-[#CAD8EA] px-4 py-2 text-xs font-semibold">Cancel</button><button type="submit" disabled={busy || !number.trim()} className="rounded-lg bg-[#174EA6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Saving..." : "Save Claim No."}</button></div>
        </form>
      </section>
    </div>,document.body)}
  </>;
}
