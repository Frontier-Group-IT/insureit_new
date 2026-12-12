import Link from "next/link";
import { ArrowRight, CircleAlert, FileWarning } from "lucide-react";
import type { ClaimReuploadRequest } from "@/lib/customer-claim-reupload";

/** Compact customer alert shared by claim overview, stage and completed-claim screens. */
export function CustomerClaimReuploadNotice({
  requests, accountId, claimId,
}: {
  requests: ClaimReuploadRequest[];
  accountId: string;
  claimId: string;
}) {
  if (!requests.length) return null;
  const actionNeeded = requests.some((request) => request.status === "action_required");

  return (
    <section
      aria-label="Claim document re-upload requests"
      className={`sticky top-[70px] z-30 overflow-hidden rounded-xl border border-l-4 bg-white px-3 py-3 shadow-[0_3px_12px_rgba(7,29,73,0.035)] sm:px-4 ${actionNeeded ? "border-[#E2E8F1] border-l-[#D29B3D]" : "border-[#DCE7F4] border-l-[#3979C3]"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${actionNeeded ? "bg-[#FFF3DF] text-[#AF7723]" : "bg-[#EAF2FF] text-[#2562A7]"}`}>
            <FileWarning className="h-[18px] w-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[13px] font-semibold leading-5 text-[#102A52] sm:text-[14px]">
              {actionNeeded ? "Please update your document" : "Replacement submitted — awaiting verification"}
            </h2>
            <p className="text-[11px] leading-4 text-[#64748B]">
              {actionNeeded ? "Replace the document requested by Operations." : "Operations will review the uploaded replacement."}
            </p>
          </div>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold ${actionNeeded ? "bg-[#FFF3DF] text-[#995E0B]" : "bg-[#EAF2FF] text-[#20599B]"}`}>
          <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          {actionNeeded ? "Action required" : "Awaiting verification"}
        </span>
      </div>
      <div className="mt-2 divide-y divide-[#EBEFF5]">
        {requests.map((request) => (
          <div key={request.id} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 py-2 last:pb-0 sm:flex-nowrap">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px]">
              <span className="min-w-0 break-words font-semibold text-[#17365D]">{request.documentType}</span>
              <span className="min-w-0 break-words text-[#697B93]">
                <span className="mr-1 text-[#B78228]" aria-hidden="true">•</span>
                {request.status === "action_required" ? request.reason : "Replacement uploaded. Awaiting Operations verification."}
              </span>
            </div>
            {request.status === "action_required" ? (
              <Link
                href={{
                  pathname: `/customer/claims/${encodeURIComponent(claimId)}/stage/${request.stage}`,
                  query: { account: accountId, mode: "edit", request: request.id },
                }}
                className="inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#C5D6EB] bg-white px-3 text-[11px] font-semibold text-[#15599F] transition hover:border-[#7DA9D9] hover:bg-[#F2F7FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15599F]"
              >
                Replace now <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
