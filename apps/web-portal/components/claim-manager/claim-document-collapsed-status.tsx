import { CheckCircle2, Clock, ShieldX } from "lucide-react";

type ClaimDocumentCollapsedStatusProps = {
  verifiedCount: number;
  pendingCount: number;
  rejectedCount?: number;
  showLabels?: boolean;
};

export function ClaimDocumentCollapsedStatus({ verifiedCount, pendingCount, rejectedCount = 0, showLabels = true }: ClaimDocumentCollapsedStatusProps) {
  return (
    <div
      className="flex min-h-11 flex-wrap items-center gap-2 px-1 py-1.5"
      aria-label={`${verifiedCount} verified files, ${pendingCount} pending files, ${rejectedCount} awaiting re-upload`}
      data-claim-document-collapsed-status="true"
    >
      <span
        className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#F0FAF4] px-2.5 text-[#071D49]"
        aria-label={`${verifiedCount} verified files`}
      >
        <CheckCircle2 aria-hidden="true" size={17} strokeWidth={2.4} className="text-[#16A34A]" />
        <span className="text-[12px] font-semibold leading-none">{verifiedCount}{showLabels ? " Verified" : ""}</span>
      </span>
      <span
        className={`inline-flex h-8 items-center gap-1.5 rounded-xl bg-[#FFF6EA] px-2.5 text-[#071D49] ${pendingCount > 0 ? "ring-1 ring-orange-300 shadow-[0_0_12px_rgba(249,115,22,0.28)] motion-safe:animate-pulse" : ""}`}
        aria-label={`${pendingCount} pending files`}
      >
        <Clock aria-hidden="true" size={17} strokeWidth={2.4} className="text-[#F97316]" />
        <span className="text-[12px] font-semibold leading-none">{pendingCount}{showLabels ? " Pending" : ""}</span>
      </span>
      {rejectedCount > 0 ? <span className="inline-flex h-8 items-center gap-1 rounded-xl bg-red-50 px-2 text-[11px] font-semibold text-red-700"><ShieldX aria-hidden="true" size={16}/>{rejectedCount} Re-upload</span> : null}
    </div>
  );
}
