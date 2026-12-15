import type { ReactNode } from "react";
import type { DriverInjury } from "@/lib/customer-spot-driver-injury";

export function ClaimDriverInjuryArtwork() {
  return <span className="flex shrink-0 items-center border-r border-[#B8CBE6] pr-3" aria-hidden="true"><img src="/assets/customer-3d-icons/driver-injury-accident.webp" alt="" width={67} height={51} className="h-10 w-auto object-contain" /></span>;
}

export function ClaimDriverInjuryStrip({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#D4E2F6] bg-[#E6EEFC] px-3 py-2 text-[12px] text-[#193659] ${className}`}><ClaimDriverInjuryArtwork />{children}</div>;
}

function Answer({ value }: { value: boolean }) {
  return <strong className="rounded-full bg-[#D1E3FB] px-2 py-0.5 font-bold text-[#174A87]">{value ? "Yes" : "No"}</strong>;
}

export function ClaimDriverInjurySummary({ injury, className }: { injury: DriverInjury; className?: string }) {
  return <ClaimDriverInjuryStrip className={className}>
    <span className="flex shrink-0 items-center gap-2 font-medium">Is the driver injured? <Answer value={injury.driver_injured} /></span>
    {injury.driver_injured ? <>
      <span className="flex shrink-0 items-center gap-2 border-l border-[#B8CBE6] pl-3 font-medium">Death: <Answer value={injury.driver_deceased} /></span>
      <span className="min-w-0 flex-[1_1_240px] whitespace-pre-wrap break-words sm:border-l sm:border-[#B8CBE6] sm:pl-3">Remarks / Description: <strong className="font-semibold">{injury.driver_injury_remarks ?? "—"}</strong></span>
    </> : null}
  </ClaimDriverInjuryStrip>;
}

/** Completed Customer internal claims only: visual checkbox indicators, not editable controls. */
export function CompletedCustomerDriverInjurySummary({ injury }: { injury: DriverInjury }) {
  const indicator = (value: boolean, label: string) => <span className="flex shrink-0 items-center gap-2 text-[12px] font-medium text-[#071D49]"><span aria-hidden="true" className={`grid h-4 w-4 place-items-center rounded-[3px] border ${value ? "border-[#0759E8] bg-[#0759E8] text-white" : "border-[#AAB8CA] bg-white"}`}>{value ? "✓" : null}</span><span>{label}<span className="sr-only">: {value ? "Yes" : "No"}</span></span></span>;
  return <div data-completed-customer-injury className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-[#DCE2EA] bg-white px-3 py-2">
    <span className="flex shrink-0 items-center border-r border-[#DCE2EA] pr-3" aria-hidden="true"><span className="grid h-11 w-12 place-items-center rounded-lg border border-[#DCE2EA] bg-white"><img src="/assets/customer-3d-icons/driver-injury-accident.webp" alt="" width={67} height={51} className="h-9 w-auto object-contain"/></span></span>
    {indicator(injury.driver_injured, "Is the driver injured?")}
    {injury.driver_injured ? <>
      <span className="border-l border-[#DCE2EA] pl-3">{indicator(injury.driver_deceased, "Death")}</span>
      <div className="min-w-0 flex-[1_1_240px] sm:border-l sm:border-[#DCE2EA] sm:pl-3"><p className="text-[10px] font-semibold uppercase text-[#174EA6]">Description</p><div className="mt-1 min-h-[34px] whitespace-pre-wrap break-words rounded-md border border-[#D2D8E0] bg-white px-2.5 py-1.5 text-[12px] text-[#071D49]">{injury.driver_injury_remarks || "—"}</div></div>
    </> : null}
  </div>;
}
