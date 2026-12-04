"use client";

import { useFullscreenPageSize } from "@/lib/use-fullscreen-page-size";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, Search } from "lucide-react";
import { IntermediaryTabs } from "./intermediary-tabs";
import { FormSubmitButton } from "@/components/form-submit-button";
import { FreshAccountReviewLink } from "./applications/account-review-back-link";
import { createLinkedIntermediaryAccount } from "./applications/[id]/account-review-actions";
import { WorkflowSuccessToast } from "./applications/workflow-success-toast";
import { PermanentDeleteButton } from "@/components/permanent-delete-button";

export type PartnerRegisterRow = {
  id: string;
  isApplicationOnly?: boolean;
  applicationId: string;
  partnerRecordId: string | null;
  displayName: string;
  mobile: string;
  partnerId: string;
  groupId: string | null;
  groupName: string | null;
  associateCount: number | null;
  branchCount: number | null;
  accountType: string;
  assignedRm: string;
  onboardingDate: string;
  linkedLabel: string;
  linkedHref: string | null;
  portalAccess: string;
  partnerStatus: string;
  policyCount: number | null;
  customerCount: number | null;
  netPremium: number | null;
  payout: number | null;
  active: boolean;
  createType: "posp" | "misp";
  canCreateLinked: boolean;
  searchText: string;
};

type PartnerFilter = "" | "all" | "active" | "onboarding";
type BusinessPeriod = "all" | "mtd" | "last_month" | "custom";

const NORMAL_PAGE_SIZE = 10;
const partnerActionBaseClassName = "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg border bg-transparent px-3 text-[9px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:translate-y-px";
const partnerCreateActionClassName = `${partnerActionBaseClassName} intermediary-action-green border-emerald-500 text-emerald-600 hover:bg-emerald-50 focus-visible:ring-emerald-300`;
const partnerReviewActionClassName = `${partnerActionBaseClassName} intermediary-action-amber border-orange-400 text-orange-600 hover:bg-orange-50 focus-visible:ring-orange-300`;
const partnerViewActionClassName = `${partnerActionBaseClassName} intermediary-action-blue border-[#315FEA] text-[#315FEA] hover:bg-[#EEF3FF] focus-visible:ring-[#818CF8]`;

export function PartnerRegisterClient({
  rows,
  initialSearch,
  initialStatus,
  initialPeriod = "all",
  initialDateFrom,
  initialDateTo,
  success,
  error,
  loadError,
  canPermanentDelete,
}: {
  rows: PartnerRegisterRow[];
  canPermanentDelete: boolean;
  initialSearch: string;
  initialStatus: string;
  initialPeriod?: BusinessPeriod;
  initialDateFrom?: string;
  initialDateTo?: string;
  success?: string;
  error?: string;
  loadError: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const initialFilter = initialStatus === "active" || initialStatus === "onboarding" ? initialStatus : "";
  const [status, setStatus] = useState(initialFilter);
  const [selectedFilter, setSelectedFilter] = useState<PartnerFilter>(initialFilter || "all");
  const [rmFilter, setRmFilter] = useState("");
  const [periodSelection, setPeriodSelection] = useState<BusinessPeriod>(initialPeriod);
  const [customOpen, setCustomOpen] = useState(false);
  const [customFrom, setCustomFrom] = useState(initialDateFrom ?? "");
  const [customTo, setCustomTo] = useState(initialDateTo ?? "");
  const [customError, setCustomError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const normalized = search.trim().toLowerCase();

  const rmOptions = useMemo(() => Array.from(new Set(rows.map((row) => row.assignedRm).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [rows]);
  const searchedRows = useMemo(() => normalized ? rows.filter((row) => row.searchText.includes(normalized) || (normalized.replace(/\D/g, "").length >= 3 && row.mobile.replace(/\D/g, "").includes(normalized.replace(/\D/g, "")))) : rows, [normalized, rows]);
  const scopedRows = useMemo(() => searchedRows.filter((row) => {
    if (rmFilter && row.assignedRm !== rmFilter) return false;
    return true;
  }), [searchedRows, rmFilter]);
  const counts = useMemo(() => scopedRows.reduce((acc, row) => {
    if (row.active) acc.active += 1;
    else acc.onboarding += 1;
    return acc;
  }, { active: 0, onboarding: 0 }), [scopedRows]);
  const visibleRows = useMemo(() => {
    const filtered = status === "active" ? scopedRows.filter((row) => row.active) : status === "onboarding" ? scopedRows.filter((row) => !row.active) : scopedRows;
    // Include all authorized partners even with zero business in the selected period.
    // Rank by selected-period net premium before pagination.
    return [...filtered].sort((a, b) => (b.netPremium ?? 0) - (a.netPremium ?? 0)
      || (b.policyCount ?? 0) - (a.policyCount ?? 0)
      || a.displayName.localeCompare(b.displayName));
  }, [scopedRows, status]);
  const totalRecords = visibleRows.length;
  const pageSize = useFullscreenPageSize(NORMAL_PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStartIndex = (safePage - 1) * pageSize;
  const pageRows = visibleRows.slice(pageStartIndex, pageStartIndex + pageSize);
  const showingStart = totalRecords === 0 ? 0 : pageStartIndex + 1;
  const showingEnd = totalRecords === 0 ? 0 : Math.min(pageStartIndex + pageSize, totalRecords);
  const extraFilterCount = Number(Boolean(rmFilter));

  useEffect(() => {
    // Preserve period and custom dates when updating text/status filters.
    const params = new URLSearchParams(window.location.search);
    if (search.trim()) params.set("q", search.trim());
    else params.delete("q");
    if (status) params.set("account_status", status);
    else params.delete("account_status");
    const nextUrl = "/intermediaries/partner" + (params.size ? "?" + params.toString() : "");
    if (window.location.pathname + window.location.search !== nextUrl) window.history.replaceState(null, "", nextUrl);
  }, [search, status]);

  useEffect(() => {
    setPeriodSelection(initialPeriod);
    setCustomFrom(initialDateFrom ?? "");
    setCustomTo(initialDateTo ?? "");
    setCurrentPage(1);
  }, [initialPeriod, initialDateFrom, initialDateTo]);

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages));
  }, [totalPages]);

  // Keep the ranking fresh without reloading the page or polling in background tabs.
  // A foreground refresh recalculates the selected reporting period.
  useEffect(() => {
    let lastSyncAt = Date.now();
    const refreshIfDue = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastSyncAt < 5 * 60_000) return;
      lastSyncAt = Date.now();
      router.refresh();
    };
    const interval = window.setInterval(refreshIfDue, 60_000);
    document.addEventListener("visibilitychange", refreshIfDue);
    window.addEventListener("focus", refreshIfDue);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshIfDue);
      window.removeEventListener("focus", refreshIfDue);
    };
  }, [router]);

  const successMessage = success === "portal_login_invited"
    ? "Password creation link sent."
    : success === "portal_invite_resent"
      ? "A fresh password creation link has been sent."
      : success === "documents_completed"
        ? "Documents saved and Partner activated."
        : "Action completed.";

  function selectFilter(next: Exclude<PartnerFilter, "">) {
    setSelectedFilter(next);
    setStatus(next === "all" ? "" : next);
    setCurrentPage(1);
  }

  function clearExtraFilters() {
    setRmFilter("");
  }

  function navigatePeriod(next: BusinessPeriod, from?: string, to?: string) {
    const params = new URLSearchParams(window.location.search);
    if (next === "all") params.delete("period");
    else params.set("period", next);
    if (next === "custom" && from && to) {
      params.set("from", from);
      params.set("to", to);
    } else {
      params.delete("from");
      params.delete("to");
    }
    setCurrentPage(1);
    router.push("/intermediaries/partner" + (params.size ? "?" + params.toString() : ""));
  }

  function selectPeriod(next: BusinessPeriod) {
    setPeriodSelection(next);
    setCustomError("");
    if (next === "custom") {
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    navigatePeriod(next);
  }

  function applyCustomPeriod() {
    if (!customFrom || !customTo || customFrom > customTo) {
      setCustomError("Choose a valid From and To date.");
      return;
    }
    setCustomError("");
    setCustomOpen(false);
    navigatePeriod("custom", customFrom, customTo);
  }

  return (
    <div className="mx-auto max-w-[1480px] space-y-4 pb-6">
      {success ? <WorkflowSuccessToast message={successMessage} durationMs={4000} /> : null}
      {error ? <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[10.5px] font-medium text-red-700">The requested action could not be completed. Please try again. If the problem continues, contact the system administrator.</div> : null}
      {canPermanentDelete ? <PartnerDeletePanel rows={rows} /> : null}
      <section className="overflow-hidden rounded-2xl border border-[#DCE5EF] bg-white shadow-sm">
        <IntermediaryTabs active="partner" embedded />
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E7ECF3] bg-[#FAFBFD] px-5 py-3">
          <h2 className="mr-1 whitespace-nowrap text-[12.5px] font-semibold text-[#17203A]">Partner Register</h2>
          <form onSubmit={(event) => event.preventDefault()} className="relative min-w-[240px] flex-1 lg:max-w-[380px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Search partner, mobile, email, ID or RM" className="h-9 w-full rounded-lg border border-[#D8E1EC] bg-white pl-9 pr-3 text-[10.5px] text-[#17203A] outline-none placeholder:text-[#94A3B8] focus:border-[#315FEA] focus:ring-2 focus:ring-[#E6ECFF]" />
          </form>
          <select aria-label="Assigned RM" value={rmFilter} onChange={(event) => { setRmFilter(event.target.value); setCurrentPage(1); }} className="h-9 min-w-[150px] rounded-lg border border-[#D8E1EC] bg-white px-2.5 text-[9.5px] font-semibold text-[#26374F] outline-none focus:border-[#315FEA]">
            <option value="">All RMs</option>
            {rmOptions.map((rm) => <option key={rm} value={rm}>{rm}</option>)}
          </select>
          <div className="relative flex items-center gap-1">
            <select aria-label="Business period" value={periodSelection}
              onChange={(event) => selectPeriod(event.target.value as BusinessPeriod)}
              className="h-9 w-[142px] rounded-lg border border-[#D8E1EC] bg-white px-2.5 text-[9.5px] font-semibold text-[#26374F] outline-none focus:border-[#315FEA]">
              <option value="all">All</option>
              <option value="mtd">MTD</option>
              <option value="last_month">Last Month</option>
              <option value="custom">Custom</option>
            </select>
            {periodSelection === "custom" && !customOpen ? (
              <button type="button" onClick={() => setCustomOpen(true)}
                className="h-9 rounded-lg border border-[#D8E1EC] bg-white px-2 text-[9px] font-semibold text-[#315FEA] hover:bg-[#F2F6FF]">
                Dates
              </button>
            ) : null}
            {customOpen ? (
              <div className="absolute right-0 top-full z-30 mt-1 w-[290px] rounded-xl border border-[#D8E1EC] bg-white p-3 shadow-lg">
                <p className="mb-2 text-[10px] font-semibold text-[#17203A]">Custom business dates</p>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[9px] font-medium text-[#526178]">From
                    <input type="date" aria-label="Business from date" value={customFrom}
                      onChange={(event) => { setCustomFrom(event.target.value); setCustomError(""); }}
                      className="mt-1 block h-9 w-full rounded-lg border border-[#D8E1EC] bg-white px-1 text-[10px] text-[#26374F]" />
                  </label>
                  <label className="text-[9px] font-medium text-[#526178]">To
                    <input type="date" aria-label="Business to date" value={customTo}
                      onChange={(event) => { setCustomTo(event.target.value); setCustomError(""); }}
                      className="mt-1 block h-9 w-full rounded-lg border border-[#D8E1EC] bg-white px-1 text-[10px] text-[#26374F]" />
                  </label>
                </div>
                {customError ? <p role="alert" className="mt-2 text-[10px] text-red-700">{customError}</p> : null}
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => { setCustomOpen(false); setPeriodSelection(initialPeriod); setCustomError(""); }}
                    className="h-8 rounded-lg border border-[#D8E1EC] px-3 text-[10px] font-semibold text-[#526178]">Cancel</button>
                  <button type="button" onClick={applyCustomPeriod}
                    className="h-8 rounded-lg bg-[#17365F] px-3 text-[10px] font-semibold text-white">Apply</button>
                </div>
              </div>
            ) : null}
          </div>
          {extraFilterCount ? <button type="button" onClick={clearExtraFilters} className="h-9 rounded-lg px-2.5 text-[8.5px] font-bold text-[#526178] hover:bg-[#F1F5F9] hover:text-[#17365D]">Clear filters ({extraFilterCount})</button> : null}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 whitespace-nowrap text-[9.5px] font-semibold">
            <FilterButton label="All" count={scopedRows.length} active={selectedFilter === "all"} onClick={() => selectFilter("all")} />
            <FilterButton label="Active" count={counts.active} active={selectedFilter === "active"} onClick={() => selectFilter("active")} />
            <FilterButton label="Onboarding" count={counts.onboarding} active={selectedFilter === "onboarding"} onClick={() => selectFilter("onboarding")} />
          </div>
        </div>
        {loadError ? <div className="px-4 py-12 text-center text-[11px] text-red-700">The register could not be loaded. Please refresh the page and try again.</div> : pageRows.length ? <PartnerTable rows={pageRows} /> : <div className="px-4 py-16 text-center"><p className="text-[12px] font-semibold">No records found</p><p className="mt-1 text-[10px] text-[#64748B]">Try changing the search, RM or status filter.</p></div>}
        {!loadError ? (
          <div className="flex flex-col gap-3 border-t border-[#E7ECF3] bg-white px-4 py-3.5 text-[10px] text-[#64748B] sm:flex-row sm:items-center sm:justify-between">
            <span>Showing {showingStart}–{showingEnd} of {totalRecords}</span>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage <= 1} className="inline-flex h-8 items-center justify-center rounded-lg border border-[#DCE5EF] bg-white px-3 font-medium text-[#526178] transition-colors enabled:hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#B6C0CF]">Previous</button>
              <span className="min-w-[42px] text-center font-medium text-[#526178]">{safePage} / {totalPages}</span>
              <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={safePage >= totalPages} className="inline-flex h-8 items-center justify-center rounded-lg border border-[#DCE5EF] bg-white px-3 font-medium text-[#526178] transition-colors enabled:hover:bg-[#F8FAFC] disabled:cursor-not-allowed disabled:bg-[#F8FAFC] disabled:text-[#B6C0CF]">Next</button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function FilterButton({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`rounded-full px-2.5 py-1.5 transition-colors duration-150 ${active ? "bg-[#E7E7E7] text-[#17203A]" : "text-[#526178] hover:bg-[#E7E7E7] hover:text-[#17203A]"}`}>{label} <span className="ml-1">{count}</span></button>;
}

function PartnerTable({ rows }: { rows: PartnerRegisterRow[] }) {
  const money = (value: number | null) => value === null ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
  return <div className="overflow-x-auto">
    <table className="operations-intermediary-table w-full min-w-[1180px] table-fixed text-left text-[10.5px]">
      <thead className="border-b text-[8.5px] uppercase text-[#64748B]"><tr>
        <th className="w-[18%] px-4 py-3">Partner Name</th>
        <th className="w-[12%] px-3 py-3">Mobile Number</th>
        <th className="w-[13%] px-3 py-3">Assigned RM</th>
        <th className="w-[11%] px-3 py-3">Status</th>
        <th className="w-[9%] px-3 py-3 text-center">Asso./Branch</th>
        <th className="w-[8%] px-3 py-3 text-right">Customers</th>
        <th className="w-[10%] px-3 py-3 text-right">Net Premium</th>
        <th className="w-[9%] px-3 py-3 text-right">Payout</th>
        <th className="w-[10%] px-3 py-3 text-center">Action</th>
      </tr></thead>
      <tbody className="divide-y">{rows.map((row) => {
        const label = `${row.createType.toUpperCase()} ${row.partnerStatus}`;
        return <tr key={row.id} className="h-[52px] transition hover:bg-[#F8FAFF]">
          <td className="px-4 py-3"><div className="min-w-0"><FreshAccountReviewLink href={`/intermediaries/applications/${row.applicationId}`} className="block truncate font-semibold text-[#0F2A55] hover:text-[#315FEA] hover:underline">{row.displayName}</FreshAccountReviewLink><span className="mt-0.5 block truncate text-[9px] font-medium text-[#8190A4]">{row.partnerId}</span>{row.groupId && row.groupName ? <div className="mt-0.5 min-w-0 text-[9.5px]"><Link href={`/intermediaries/groups/${encodeURIComponent(row.groupId)}`} title={`Open ${row.groupName} Group details`} className="block truncate font-semibold text-[#2563EB] underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2563EB]">{row.groupName}</Link></div> : null}</div></td>
          <td className="truncate px-3 py-3 font-medium text-[#17203A]" title={row.mobile}>{row.mobile}</td>
          <td className={`truncate px-3 py-3 ${row.assignedRm === "Not assigned" ? "font-medium text-amber-700" : "text-[#17203A]"}`} title={row.assignedRm}>{row.assignedRm}</td>
          <td className="px-3 py-3"><Status value={label} tone="account" /></td>
          <td className="px-3 py-3 text-center" title="Associate accounts / registered branches"><span className="inline-flex min-w-[52px] items-center justify-center rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-1 font-bold tabular-nums text-[#1D4ED8]">{row.associateCount === null ? "—" : row.associateCount.toLocaleString("en-IN")}/{row.branchCount === null ? "—" : row.branchCount.toLocaleString("en-IN")}</span></td>
          <td className="px-3 py-3 text-right tabular-nums" title={row.customerCount === null ? "Customer attribution unavailable" : undefined}>{row.customerCount === null ? "—" : row.customerCount.toLocaleString("en-IN")}</td>
          <td className="px-3 py-3 text-right tabular-nums" title={row.netPremium === null ? "Net premium attribution unavailable" : undefined}>{money(row.netPremium)}</td>
          <td className="px-3 py-3 text-right tabular-nums" title={row.payout === null ? "Payout attribution unavailable" : undefined}>{money(row.payout)}</td>
          <td className="px-3 py-3 text-center"><div className="flex flex-col items-center gap-1.5">{renderAction(row)}</div></td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

function renderAction(row: PartnerRegisterRow) {
  if (row.linkedHref) return <FreshAccountReviewLink href={row.linkedHref} className={partnerViewActionClassName}>View {row.createType.toUpperCase()}</FreshAccountReviewLink>;
  if (!row.active) return <FreshAccountReviewLink href={`/intermediaries/applications/${row.applicationId}`} className={partnerReviewActionClassName}>Review</FreshAccountReviewLink>;
  if (!row.canCreateLinked) return <span className="text-[#94A3B8]">-</span>;
  return <form action={createLinkedIntermediaryAccount}><input type="hidden" name="application_id" value={row.applicationId} /><input type="hidden" name="registration_type" value={row.createType} /><FormSubmitButton label={`Create ${row.createType.toUpperCase()}`} pendingLabel={`Creating ${row.createType.toUpperCase()}...`} className={partnerCreateActionClassName} /></form>;
}

function Status({ value, tone = "default" }: { value: string; tone?: "default" | "linked" | "portal" | "account" }) {
  const normalized = value.toLowerCase();
  const cls = tone === "linked" ? normalized.includes("active") ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-violet-200 bg-violet-50 text-violet-700" : tone === "portal" ? "border-sky-200 bg-sky-50 text-sky-700" : tone === "account" ? normalized.includes("active") ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-50 text-slate-700";
  return <span data-register-status={tone === "linked" ? normalized.includes("active") ? "green" : "blue" : tone === "portal" ? "blue" : tone === "account" ? normalized.includes("active") ? "green" : "amber" : "slate"} className={`inline-flex rounded-md border px-2 py-1 text-[8.5px] font-semibold ${cls}`}>{value}</span>;
}

function PartnerDeletePanel({ rows, embedded = false }: { rows: PartnerRegisterRow[]; embedded?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const masterChoices = useMemo(() => rows.filter((row) => !row.isApplicationOnly).filter((row) => [row.displayName, row.partnerId, row.mobile, row.id].join(" ").toLowerCase().includes(query.trim().toLowerCase())), [rows, query]);
  const applicationChoices = useMemo(() => rows.filter((row) => row.isApplicationOnly).filter((row) => [row.displayName, row.partnerId, row.mobile, row.applicationId].join(" ").toLowerCase().includes(query.trim().toLowerCase())), [rows, query]);
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const selectedApplication = rows.find((row) => row.isApplicationOnly && row.applicationId === selectedApplicationId) ?? null;
  const selected = rows.find((row) => row.id === selectedId) ?? null;
  return <section className={embedded ? "it-super-user-delete-panel border-b border-red-100 bg-gradient-to-r from-red-50 via-white to-amber-50" : "it-super-user-delete-panel overflow-hidden rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 via-white to-amber-50 shadow-sm"}>
    <button type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} className="flex w-full items-center gap-3 border-b border-red-100 px-5 py-3 text-left">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-red-100 text-red-600"><AlertTriangle className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[11px] font-bold uppercase tracking-wide text-red-700">IT Super User Only</span><span className="block text-[13px] font-semibold text-[#17203A]">Delete Partner Master Record</span></span>
      <span className="flex items-center gap-2 text-[10px] font-semibold text-red-700">{open ? "Collapse" : "Expand"}<ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></span>
    </button>
    {open ? <div className="grid items-end gap-3 px-5 py-4 lg:grid-cols-[minmax(150px,1fr)_minmax(200px,1.3fr)_minmax(280px,1.7fr)_auto]">
      <p className="text-[10.5px] leading-relaxed text-[#64748B]">Permanent deletion is blocked when the Partner has protected business records or dependent relationships.</p>
      <label className="grid gap-1 text-[9px] font-bold uppercase text-[#64748B]">Find Record
        <input value={query} onChange={(event) => { setQuery(event.target.value); setSelectedId(""); setSelectedApplicationId(""); }} placeholder="Search Partner name, code or mobile" className="h-10 rounded-xl border border-[#D8E1EC] bg-white px-3 text-[11px] font-normal normal-case outline-none focus:border-[#315B9A]" />
      </label>
      <label className="grid gap-1 text-[9px] font-bold uppercase text-[#64748B]">Select Exact Record
        <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="h-10 rounded-xl border border-[#D8E1EC] bg-white px-3 text-[11px] font-normal normal-case text-[#17203A]">
          <option value="">Choose a Partner</option>
          {masterChoices.map((row) => <option key={row.id} value={row.id}>{row.displayName} · {row.partnerId} · {row.mobile}</option>)}
        </select>
      </label>
      <div className="min-w-[130px]">{selected ? <PermanentDeleteButton kind="partner" id={selected.id} relatedId={selected.partnerRecordId ?? undefined} name={selected.displayName} label="Delete Partner" /> : <button type="button" disabled className="h-10 w-full rounded-xl bg-red-300 px-4 text-[11px] font-bold text-white opacity-60">Delete Partner</button>}</div>
      <div className="border-t border-red-100 pt-3 lg:col-span-4">
        <p className="mb-2 text-[11px] font-bold text-[#17203A]">Delete Pending Onboarding Application</p>
        <p className="mb-3 text-[10.5px] text-[#64748B]">Only unlinked pending applications can be deleted. Linked business, registration or portal-account history blocks deletion.</p>
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(220px,1fr)_auto]">
          <label className="grid gap-1 text-[9px] font-bold uppercase text-[#64748B]">Select Exact Pending Application
            <select aria-label="Select exact pending onboarding application" value={selectedApplicationId} onChange={(event) => setSelectedApplicationId(event.target.value)} className="h-10 rounded-xl border border-[#D8E1EC] bg-white px-3 text-[11px] font-normal normal-case text-[#17203A]">
              <option value="">Choose a Pending Application</option>
              {applicationChoices.map((row) => <option key={row.applicationId} value={row.applicationId}>{row.displayName} · {row.partnerId} · {row.mobile}</option>)}
            </select>
          </label>
          <div className="min-w-[180px]">{selectedApplication ? <PermanentDeleteButton kind="onboarding_application" id={selectedApplication.applicationId} name={selectedApplication.displayName} label="Delete Pending Application" /> : <button type="button" disabled className="h-10 w-full rounded-xl bg-red-300 px-4 text-[11px] font-bold text-white opacity-60">Delete Pending Application</button>}</div>
        </div>
      </div>
    </div> : null}
  </section>;
}
