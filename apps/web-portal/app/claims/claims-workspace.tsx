"use client";
import { RegisterEmptyState } from "@/components/shared/register-empty-state";

import { useFullscreenPageSize } from "@/lib/use-fullscreen-page-size";

import { INTERNAL_JOURNEY_STAGES, projectInternalClaim } from "@insureit/claim-journey";
import Image from "next/image";
import { FileText, LoaderCircle, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { type QueueClaimRow } from "@/components/claim-manager/claim-queue-table";
import { OperationsSearchAutocomplete } from "@/components/operations-search-autocomplete";
import { claimStatuses, isCustomerActionAwaited, isDocumentVerificationPending, isManagerActionRequired, isOpenClaimStatus, operationsQueueForKey, terminalClaimStatuses, type ClaimStatus } from "@/lib/claim-workflow";
import { getInsurerLogo } from "@/lib/insurer-logo";

type SearchParams = { queue?: string; journey?: string; status?: string; q?: string; page?: string; mode?: string };
const NORMAL_PAGE_SIZE = 10;
const workflowStages = INTERNAL_JOURNEY_STAGES.map((stage) => ({
  key: stage.key.replaceAll("_", "-"),
  label: stage.label,
  statuses: claimStatuses.filter((status) => projectInternalClaim(status).stageKey === stage.key),
}));

export function ClaimsWorkspace({ rows, initialParams, loadError, canAddClaim }: { rows: QueueClaimRow[]; initialParams: SearchParams; loadError: string | null; canAddClaim: boolean }) {
  const [query, setQuery] = useState(initialParams.q ?? "");
  const [selectedStatus, setSelectedStatus] = useState(initialParams.status && initialParams.status !== "all" ? initialParams.status : "");
  const [selectedStage, setSelectedStage] = useState(initialParams.journey ?? "");
  const [page, setPage] = useState(Math.max(1, Number(initialParams.page ?? "1") || 1));
  const [activeMode, setActiveMode] = useState<"internal" | "external">(initialParams.mode === "external" ? "external" : "internal");
  const selectedJourney = workflowStages.find((stage) => stage.key === selectedStage);
  const normalized = query.trim().toLowerCase();
  const visibleRows = useMemo(() => rows.filter((claim) => {
    const journeyStage = projectInternalClaim(claim.current_status).stageLabel;
    const haystack = [claim.claim_no, claim.insurer_claim_no, claim.current_status, journeyStage, claim.customers?.company_name, claim.customers?.contact_name, claim.customers?.phone, claim.vehicles?.vehicle_no, claim.vehicles?.make, claim.vehicles?.model, claim.policies?.policy_no, claim.insurance_companies?.name, claim.assignee?.full_name].filter(Boolean).join(" ").toLowerCase();
    return matchesQueue(claim.current_status, initialParams.queue) && (!selectedJourney || selectedJourney.statuses.includes(claim.current_status)) && (!selectedStatus || claim.current_status === selectedStatus) && (!normalized || haystack.includes(normalized));
  }), [initialParams.queue, normalized, rows, selectedJourney, selectedStatus]);
  useEffect(() => { setPage(1); }, [query, selectedStage, selectedStatus, activeMode]);
  useEffect(() => {
    const params = new URLSearchParams();
    if (initialParams.queue) params.set("queue", initialParams.queue);
    if (selectedStage) params.set("journey", selectedStage);
    if (activeMode === "external") params.set("mode", activeMode);
    if (query.trim()) params.set("q", query.trim());
    if (selectedStatus) params.set("status", selectedStatus);
    if (page > 1) params.set("page", String(page));
    const nextUrl = `/claims${params.size ? `?${params.toString()}` : ""}`;
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) window.history.replaceState(null, "", nextUrl);
  }, [activeMode, initialParams.journey, initialParams.queue, page, query, selectedStage, selectedStatus]);

  const internalRows = visibleRows.filter((claim) => !isExternalClaim(claim));
  const externalRows = visibleRows.filter(isExternalClaim).sort((left, right) => Number(right.assistance_status === "requested") - Number(left.assistance_status === "requested"));
  const activeRows = activeMode === "external" ? externalRows : internalRows;
  const assistanceRequested = externalRows.filter((claim) => claim.claim_service_mode === "self_managed" && claim.assistance_status === "requested").length;
  return <div className="flex min-h-[calc(100dvh-185px)] flex-col md:min-h-[calc(100dvh-83px)]">
    <div className="mb-2 border-b border-[#E5ECF5] bg-[#F8FAFC] px-4 py-3 sm:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#17365D] text-white shadow-[0_10px_22px_rgba(23,54,93,0.18)]"><FileText className="h-5 w-5" /></span>
            <h2 className="shrink-0 text-[18px] font-semibold leading-tight text-[#0F172A]">Claim Portfolio</h2>
          </div>
          <nav aria-label="Claim type" className="flex w-fit max-w-full items-center gap-0.5 rounded-lg border border-[#DCE5F1] bg-[#F8FAFD] p-0.5">
            <button type="button" onClick={() => setActiveMode("internal")} aria-current={activeMode === "internal" ? "page" : undefined} className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-left text-[11px] font-semibold transition-colors ${activeMode === "internal" ? "bg-[#E4F0FC] text-[#003A83]" : "text-[#5C6878] hover:bg-[#F1F5FA] hover:text-[#071D49]"}`}>
              Internal claims <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${activeMode === "internal" ? "bg-[#D5E7FA] text-[#003A83]" : "bg-[#EEF3F9] text-[#5C6878]"}`}>{internalRows.length}</span>
            </button>
            <button type="button" onClick={() => setActiveMode("external")} aria-current={activeMode === "external" ? "page" : undefined} className={`shrink-0 whitespace-nowrap rounded-md px-3 py-1.5 text-left text-[11px] font-semibold transition-colors ${activeMode === "external" ? "bg-[#E4F0FC] text-[#003A83]" : "text-[#5C6878] hover:bg-[#F1F5FA] hover:text-[#071D49]"}`}>
              External claims <span className={`ml-1 rounded-full px-1.5 py-0.5 text-[10px] ${activeMode === "external" ? "bg-[#D5E7FA] text-[#003A83]" : assistanceRequested ? "bg-amber-100 text-amber-800" : "bg-[#EEF3F9] text-[#5C6878]"}`}>{externalRows.length}</span>
            </button>
          </nav>
        </div>
        <form onSubmit={(event) => event.preventDefault()} className="flex min-w-0 flex-1 items-center gap-2 max-md:flex-col max-md:items-stretch lg:justify-end">
          <OperationsSearchAutocomplete value={query} onChange={setQuery} options={rows.flatMap(claim => [claim.claim_no,claim.insurer_claim_no || "",claim.customers?.contact_name || "",claim.customers?.company_name || "",claim.vehicles?.vehicle_no || "",claim.policies?.policy_no || "",claim.insurance_companies?.name || ""])} label="Search claims" placeholder="Search by customer, vehicle no., claim no., policy no., control no." hints={["Search customer…","Search vehicle…","Search claim number…","Search policy…"]} className="h-10 w-full min-w-0 rounded-lg border border-[#CCD6E4] bg-white px-3.5 text-[12px] font-normal text-[#071D49] shadow-sm outline-none focus:border-[#174EA6] focus:ring-4 focus:ring-blue-100" />
          <select value={selectedStage || "all"} onChange={(event) => { setSelectedStage(event.target.value === "all" ? "" : event.target.value); setSelectedStatus(""); }} aria-label="Filter by claim stage" className="h-10 w-[220px] rounded-lg border border-[#D4DDE9] bg-white px-3 text-[12px] font-medium text-[#071D49] shadow-sm outline-none focus:border-[#174EA6] max-md:w-full"><option value="all">All claim stages</option>{workflowStages.map((stage) => <option key={stage.key} value={stage.key}>{stage.label}</option>)}</select>
          {canAddClaim ? <Link prefetch={false} href="/claims/new" className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#003A83] px-4 text-[12px] font-semibold text-white shadow-sm transition hover:bg-[#073E83] max-md:w-full"><span aria-hidden="true" className="text-[16px] leading-none">+</span><span>Add Claim</span></Link> : null}
        </form>
      </div>
    </div>
    {loadError ? <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">{loadError}</div> : null}
    <ClaimSection title={activeMode === "external" ? "External claims" : "Internal claims"} count={activeRows.length} tone={activeMode === "external" ? "secondary" : "primary"} assistanceRequested={activeMode === "external" ? assistanceRequested : 0}>
      <LocalClaimQueueTable rows={activeRows} page={page} onPageChange={setPage} />
    </ClaimSection>
  </div>;
}

function ClaimSection({ title, count, tone, assistanceRequested = 0, children }: { title: string; count: number; tone: "primary" | "secondary"; assistanceRequested?: number; children: ReactNode }) {
  const sectionClass = tone === "primary" ? "border-[#D8E3F2] bg-white" : assistanceRequested ? "border-amber-200 bg-amber-50/35" : "border-[#E1E7F0] bg-[#FBFCFE]";
  return <section className={`flex min-h-[400px] flex-1 flex-col overflow-hidden rounded-xl border ${sectionClass}`}><div className={`flex flex-wrap items-center gap-2 border-b border-inherit px-3 py-2.5 ${tone === "primary" ? "justify-start" : "justify-between"}`}><h2 className="text-[14px] font-semibold text-[#071D49]">{title}</h2><span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${assistanceRequested ? "bg-amber-100 text-amber-800" : "bg-[#EEF4FC] text-[#174EA6]"}`}>{count} claim{count === 1 ? "" : "s"}{assistanceRequested ? ` • ${assistanceRequested} assistance` : ""}</span></div>{children}</section>;
}

function LocalClaimQueueTable({ rows, page, onPageChange }: { rows: QueueClaimRow[]; page: number; onPageChange: (page: number) => void }) {
  const [processingClaimId, setProcessingClaimId] = useState<string | null>(null);
  const navigatingClaimRef = useRef<string | null>(null);
  // Give the clicked row one paint to show Processing before performing a full
  // browser navigation. The original href still works when JavaScript is off.
  function proceedToClaim(event: MouseEvent<HTMLAnchorElement>, claimId: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (navigatingClaimRef.current) return;
    navigatingClaimRef.current = claimId;
    const target = event.currentTarget.href;
    setProcessingClaimId(claimId);
    window.setTimeout(() => window.location.assign(target), 80);
  }
  const pageSize = useFullscreenPageSize(NORMAL_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const start = (safePage - 1) * pageSize;
  const visibleRows = rows.slice(start, start + pageSize);
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-[#E1E7F0] bg-white shadow-[0_8px_22px_rgba(7,29,73,0.045)]">
      <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
        <table className="w-full shrink-0 min-w-[1120px] border-separate border-spacing-y-0 text-left text-[11px] leading-tight text-[#071D49]">
          <thead><tr className="bg-[#003A83] text-center text-[10.5px] font-medium tracking-[0.01em] text-white"><th className="rounded-tl-lg px-2 py-2">Customer / Mobile</th><th className="px-2 py-2">Vehicle No.</th><th className="px-2 py-2">Vehicle</th><th className="px-2 py-2">Loss Date</th><th className="px-2 py-2">Insurer</th><th className="px-2 py-2">Policy</th><th className="px-2 py-2">Control No.</th><th className="px-2 py-2">Claim No.</th><th className="px-2 py-2">Process</th><th className="rounded-tr-lg px-2 py-2">Action</th></tr></thead>
          <tbody>{visibleRows.map((claim) => {
            const customerProjection = projectInternalClaim(claim.current_status);
            const customer = claim.customers?.company_name ?? claim.customers?.contact_name ?? "-";
            const insurerName = claim.insurance_companies?.name ?? null;
            const insurerLogo = getInsurerLogo(insurerName);
            return <tr key={claim.id} className="group bg-white align-middle shadow-[0_1px_0_rgba(226,232,240,0.86)] transition hover:bg-[#F8FBFF]"><td className="border-r border-[#E7ECF3] px-2 py-2"><div className="min-w-0"><span className="block truncate font-medium">{customer}</span><span className="block truncate text-[10px] text-[#344256]">{claim.customers?.phone ?? "-"}</span></div></td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center">{claim.vehicles?.vehicle_no ?? "-"}</td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center">{[claim.vehicles?.make, claim.vehicles?.model].filter(Boolean).join(" ") || "-"}</td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center">{formatDate(claim.accident_at ?? claim.created_at)}</td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center"><span className="flex items-center justify-center">{insurerLogo ? <Image src={insurerLogo} alt={insurerName ? `${insurerName} logo` : "Insurance company"} width={32} height={32} className="max-h-7 max-w-[34px] w-auto object-contain" /> : <ShieldCheck className="h-4 w-4 text-[#7E91A8]" />}</span></td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center">{claim.policies?.policy_no ?? "-"}</td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center">{claim.claim_no}</td><td className="border-r border-[#E7ECF3] px-2 py-2 text-center">{claim.insurer_claim_no ?? "-"}</td><td className="border-r border-[#E7ECF3] px-2 py-2"><span className="block">{customerProjection.stageLabel}</span></td><td className="px-2 py-2 text-center"><a href={`/claims/${encodeURIComponent(claim.id)}`} onClick={(event) => proceedToClaim(event, claim.id)} aria-label={processingClaimId === claim.id ? `Processing claim ${claim.claim_no}` : `Proceed to claim ${claim.claim_no}`} aria-busy={processingClaimId === claim.id} aria-disabled={processingClaimId !== null} className="inline-flex min-h-9 min-w-[76px] items-center justify-center gap-1.5 rounded-md bg-[#003A83] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-[#071D49] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003A83] aria-disabled:cursor-wait">{processingClaimId === claim.id ? <><LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />Processing...</> : "Proceed"}</a></td></tr>;
          })}</tbody>
        </table>
        {!visibleRows.length ? <div className="flex min-h-[290px] flex-1 items-center justify-center bg-white"><RegisterEmptyState kind="claims" prominent title="No matching claims found" description="Try another search or claim-stage filter." /></div> : null}
      </div>
    </div>
    <div className="mt-auto flex items-center justify-between gap-4 border-t border-[#E4EAF2] bg-white px-5 py-4 text-[11px] font-normal text-[#344256]">
      <p>Showing {rows.length ? start + 1 : 0}–{Math.min(rows.length, safePage * pageSize)} of {rows.length}</p>
      <div className="flex items-center gap-5">
        <button type="button" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)} className="h-9 rounded-lg border border-[#DCE4EF] bg-white px-4 font-medium text-[#52647C] disabled:text-[#AAB4C2] disabled:opacity-60">Previous</button>
        <span className="min-w-[32px] text-center font-semibold text-[#344256]">{safePage} / {totalPages}</span>
        <button type="button" disabled={safePage >= totalPages} onClick={() => onPageChange(safePage + 1)} className="h-9 rounded-lg border border-[#DCE4EF] bg-white px-4 font-medium text-[#52647C] disabled:text-[#AAB4C2] disabled:opacity-60">Next</button>
      </div>
    </div>
  </div>;
}

function matchesQueue(status: ClaimStatus, queue?: string) {
  if (!queue) return true;
  const operationalQueue = operationsQueueForKey(queue);
  if (operationalQueue) return operationalQueue.statuses.includes(status);
  if (queue === "active") return isOpenClaimStatus(status);
  if (queue === "documents") return isDocumentVerificationPending(status);
  if (queue === "customer-action") return isCustomerActionAwaited(status);
  if (queue === "manager-action") return isManagerActionRequired(status);
  if (queue === "closed") return terminalClaimStatuses.includes(status);
  return true;
}
function isExternalClaim(claim: QueueClaimRow) { return claim.claim_no.trim().toUpperCase().startsWith("EXT/"); }
function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}